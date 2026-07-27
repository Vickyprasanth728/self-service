import { jest } from "@jest/globals";

const mockFindOneSetting = jest.fn();
const mockFindOneInstitute = jest.fn();
const mockResolveTerminalIdForRequest = jest.fn();

jest.unstable_mockModule("../../models/index.js", () => ({
  BusinessSetting: { findOne: mockFindOneSetting },
  BusinessInstitute: { findOne: mockFindOneInstitute }
}));

jest.unstable_mockModule("../../integrations/lms/settings/lmsCommunicationSettingsLoader.js", () => ({
  resolveTerminalIdForRequest: mockResolveTerminalIdForRequest
}));

const {
  loadCentralAdminRuntimeSettings,
  shouldSyncToCentralAdmin,
  invalidateCentralAdminSettingsCache
} = await import("../../integrations/central-admin/settings/centralAdminSettingsLoader.js");

describe("centralAdminSettingsLoader", () => {
  beforeEach(() => {
    invalidateCentralAdminSettingsCache();
    mockFindOneSetting.mockReset();
    mockFindOneInstitute.mockReset();
    mockResolveTerminalIdForRequest.mockReset();
    mockResolveTerminalIdForRequest.mockResolvedValue(10);
  });

  it("resolves global defaults when overrides are empty", async () => {
    mockFindOneSetting.mockImplementation(async ({ where }) => {
      if (where.name === "db_log") {
        return { id: 56, value: "web" };
      }
      if (where.name === "CENTRAL_ADMIN_API_URL") {
        return { id: 57, value: "https://global.example/api" };
      }
      return null;
    });
    mockFindOneInstitute.mockResolvedValue({ value: "" });

    const settings = await loadCentralAdminRuntimeSettings({ instituteId: 1, terminalId: 10 });
    expect(settings.dbLog).toBe("web");
    expect(settings.apiUrl).toBe("https://global.example/api");
    expect(shouldSyncToCentralAdmin(settings.dbLog)).toBe(false);
  });

  it("uses non-empty institute/terminal override for db_log", async () => {
    mockFindOneSetting.mockImplementation(async ({ where }) => {
      if (where.name === "db_log") {
        return { id: 56, value: "web" };
      }
      return { id: 57, value: "" };
    });
    mockFindOneInstitute.mockImplementation(async ({ where }) => {
      if (where.business_id === 56) {
        return { value: "both" };
      }
      return { value: "host.example/api" };
    });

    const settings = await loadCentralAdminRuntimeSettings({ instituteId: 1, terminalId: 10 });
    expect(settings.dbLog).toBe("both");
    expect(settings.apiUrl).toBe("host.example/api");
    expect(shouldSyncToCentralAdmin(settings.dbLog)).toBe(true);
  });

  it("marks db_log as not found when setting row is missing", async () => {
    mockFindOneSetting.mockResolvedValue(null);
    const settings = await loadCentralAdminRuntimeSettings({ instituteId: 1, terminalId: 10 });
    expect(settings.dbLogFound).toBe(false);
    expect(settings.dbLog).toBe("");
  });
});
