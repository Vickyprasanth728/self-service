import { jest } from "@jest/globals";

const mockLoadSettings = jest.fn();
const mockPost = jest.fn();
const mockPersist = jest.fn();
const mockWriteFileLogs = jest.fn();

jest.unstable_mockModule("../../integrations/central-admin/settings/centralAdminSettingsLoader.js", () => ({
  loadCentralAdminRuntimeSettings: mockLoadSettings,
  shouldSyncToCentralAdmin: (dbLog) =>
    String(dbLog ?? "")
      .trim()
      .toLowerCase() === "both",
  invalidateCentralAdminSettingsCache: jest.fn(),
  DB_LOG_SETTING: "db_log",
  CENTRAL_ADMIN_API_URL_SETTING: "CENTRAL_ADMIN_API_URL"
}));

jest.unstable_mockModule("../../integrations/central-admin/client/centralAdminApiClient.js", () => ({
  centralAdminApiClient: { postSelfServiceTransactions: mockPost },
  normalizeCentralAdminApiUrl: (url) => {
    const trimmed = String(url || "").trim();
    if (!trimmed) {
      const err = new Error("Central Admin API URL is empty or missing in business settings");
      throw err;
    }
    return /^https?:\/\//i.test(trimmed) ? trimmed.replace(/\/$/, "") : `https://${trimmed}`;
  }
}));

jest.unstable_mockModule("../../integrations/central-admin/services/centralAdminLogService.js", () => ({
  centralAdminLogService: { persistSyncAttempt: mockPersist }
}));

jest.unstable_mockModule("../../integrations/central-admin/utils/centralAdminFileLog.js", () => ({
  writeCentralAdminFileLogs: mockWriteFileLogs
}));

jest.unstable_mockModule("../../integrations/central-admin/config/centralAdmin.config.js", () => ({
  centralAdminConfig: { timeoutMs: 15000, syncAsync: false }
}));

const { CentralAdminTransactionService } = await import(
  "../../integrations/central-admin/services/centralAdminTransactionService.js"
);

const baseParams = {
  functionality: "Issue",
  patronId: "CQR07",
  itemIds: ["1556"],
  branch: "Central Library",
  system: "Self Service -4",
  university: "SRM",
  instituteId: 1,
  terminalId: 10,
  userId: 2,
  userIn: "admin1",
  result: {
    data: [{ itemid: "1556", status: "SUCCESS", title: "Book", duedate: "2026-01-15" }]
  }
};

describe("CentralAdminTransactionService db_log gate", () => {
  let service;

  beforeEach(() => {
    service = new CentralAdminTransactionService();
    mockLoadSettings.mockReset();
    mockPost.mockReset();
    mockPersist.mockReset();
    mockWriteFileLogs.mockReset();
    mockPersist.mockResolvedValue([]);
    mockWriteFileLogs.mockResolvedValue(undefined);
  });

  it("skips without checking URL when db_log is web", async () => {
    mockLoadSettings.mockResolvedValue({
      dbLog: "web",
      dbLogFound: true,
      apiUrl: "",
      terminalId: 10
    });

    await service.syncSafely(baseParams);

    expect(mockPost).not.toHaveBeenCalled();
    expect(mockPersist).toHaveBeenCalledWith(
      expect.objectContaining({
        syncStatus: "skipped",
        syncError: "db_log=web"
      })
    );
  });

  it("skips with empty-or-missing message when db_log setting is absent", async () => {
    mockLoadSettings.mockResolvedValue({
      dbLog: "",
      dbLogFound: false,
      apiUrl: "https://example.com/api",
      terminalId: 10
    });

    await service.syncSafely(baseParams);

    expect(mockPost).not.toHaveBeenCalled();
    expect(mockPersist).toHaveBeenCalledWith(
      expect.objectContaining({
        syncStatus: "skipped",
        syncError: "db_log is empty or missing"
      })
    );
  });

  it("fails when db_log is both but BI URL is empty (no env fallback)", async () => {
    mockLoadSettings.mockResolvedValue({
      dbLog: "both",
      dbLogFound: true,
      apiUrl: "",
      terminalId: 10
    });
    mockPost.mockImplementation(async (_payload, apiUrl) => {
      if (!String(apiUrl || "").trim()) {
        throw new Error("Central Admin API URL is empty or missing in business settings");
      }
      return { status: true };
    });

    await service.syncSafely(baseParams);

    expect(mockPersist).toHaveBeenCalledWith(
      expect.objectContaining({
        syncStatus: "failed",
        syncError: expect.stringMatching(/empty or missing/i)
      })
    );
  });

  it("POSTs when db_log is both and BI URL is valid", async () => {
    mockLoadSettings.mockResolvedValue({
      dbLog: "both",
      dbLogFound: true,
      apiUrl: "centraladmin.example.com/api",
      terminalId: 10
    });
    mockPost.mockResolvedValue({ status: true });

    await service.syncSafely(baseParams);

    expect(mockPost).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.arrayContaining([
          expect.objectContaining({
            itemid: "1556",
            functionality: "Issue",
            softwarename: "Self Service",
            userin: "admin1"
          })
        ])
      }),
      "centraladmin.example.com/api"
    );
    expect(mockPersist).toHaveBeenCalledWith(
      expect.objectContaining({
        syncStatus: "success"
      })
    );
  });

  it("persists no rows when item list is empty", async () => {
    mockLoadSettings.mockResolvedValue({
      dbLog: "both",
      dbLogFound: true,
      apiUrl: "https://example.com",
      terminalId: 10
    });

    await service.syncSafely({ ...baseParams, itemIds: [] });

    expect(mockLoadSettings).not.toHaveBeenCalled();
    expect(mockPost).not.toHaveBeenCalled();
    expect(mockPersist).not.toHaveBeenCalled();
  });
});
