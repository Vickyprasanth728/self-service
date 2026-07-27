import { jest } from "@jest/globals";

const mockFindOneSetting = jest.fn();
const mockFindOneInstitute = jest.fn();
const mockResolveTerminalIdForInstitute = jest.fn();

jest.unstable_mockModule("../../models/index.js", () => ({
  BusinessSetting: { findOne: mockFindOneSetting },
  BusinessInstitute: { findOne: mockFindOneInstitute }
}));

jest.unstable_mockModule("../../integrations/lms/settings/lmsCommunicationSettingsLoader.js", () => ({
  resolveTerminalIdForInstitute: mockResolveTerminalIdForInstitute
}));

const {
  loadServerTimeoutSeconds,
  runWithServerTimeout,
  invalidateServerTimeoutCache,
  DEFAULT_SERVER_TIMEOUT_SECONDS
} = await import("../../integrations/runtime/settings/serverTimeoutLoader.js");
const { AppError } = await import("../../common/errors/AppError.js");
const { ERROR_CODES } = await import("../../common/errors/errorCodes.js");

describe("serverTimeoutLoader", () => {
  beforeEach(() => {
    invalidateServerTimeoutCache();
    mockFindOneSetting.mockReset();
    mockFindOneInstitute.mockReset();
    mockResolveTerminalIdForInstitute.mockReset();
    mockResolveTerminalIdForInstitute.mockResolvedValue(10);
  });

  describe("loadServerTimeoutSeconds", () => {
    it("returns default 20 when setting is missing", async () => {
      mockFindOneSetting.mockResolvedValue(null);
      const seconds = await loadServerTimeoutSeconds({ instituteId: 1, terminalId: 10 });
      expect(seconds).toBe(DEFAULT_SERVER_TIMEOUT_SECONDS);
      expect(mockFindOneInstitute).not.toHaveBeenCalled();
    });

    it("uses global setting value when override is empty", async () => {
      mockFindOneSetting.mockResolvedValue({ id: 55, value: "25" });
      mockFindOneInstitute.mockResolvedValue({ value: "" });
      const seconds = await loadServerTimeoutSeconds({ instituteId: 1, terminalId: 10 });
      expect(seconds).toBe(25);
    });

    it("uses institute/terminal override when non-empty", async () => {
      mockFindOneSetting.mockResolvedValue({ id: 55, value: "20" });
      mockFindOneInstitute.mockResolvedValue({ value: "30" });
      const seconds = await loadServerTimeoutSeconds({ instituteId: 1, terminalId: 10 });
      expect(seconds).toBe(30);
    });

    it("falls back to 20 for invalid override / setting values", async () => {
      mockFindOneSetting.mockResolvedValue({ id: 55, value: "abc" });
      mockFindOneInstitute.mockResolvedValue({ value: "-1" });
      const seconds = await loadServerTimeoutSeconds({ instituteId: 1, terminalId: 10 });
      expect(seconds).toBe(DEFAULT_SERVER_TIMEOUT_SECONDS);
    });

    it("skips override lookup when terminal cannot be resolved", async () => {
      mockResolveTerminalIdForInstitute.mockResolvedValue(null);
      mockFindOneSetting.mockResolvedValue({ id: 55, value: "15" });
      const seconds = await loadServerTimeoutSeconds({ instituteId: 1, terminalId: null });
      expect(seconds).toBe(15);
      expect(mockFindOneInstitute).not.toHaveBeenCalled();
    });
  });

  describe("runWithServerTimeout", () => {
    it("returns work result when finished before timeout", async () => {
      mockFindOneSetting.mockResolvedValue({ id: 55, value: "2" });
      mockFindOneInstitute.mockResolvedValue(null);
      const result = await runWithServerTimeout({ instituteId: 1, terminalId: 10 }, async () => "ok");
      expect(result).toBe("ok");
    });

    it("rejects with 504 Server timeout when work exceeds timeout", async () => {
      mockFindOneSetting.mockResolvedValue({ id: 55, value: "0.05" });
      mockFindOneInstitute.mockResolvedValue(null);

      let settleLate;
      const lateWork = new Promise((resolve) => {
        settleLate = resolve;
      });

      let error;
      try {
        await runWithServerTimeout({ instituteId: 1, terminalId: 10 }, () => lateWork);
      } catch (err) {
        error = err;
      }

      expect(error).toBeInstanceOf(AppError);
      expect(error).toMatchObject({
        statusCode: 504,
        code: ERROR_CODES.SERVER_TIMEOUT,
        message: "Server timeout"
      });

      // Soft timeout: allow late work to finish without leaving open handles.
      settleLate("late");
      await lateWork;
    });
  });
});
