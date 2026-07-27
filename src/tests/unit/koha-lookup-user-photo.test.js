import { jest } from "@jest/globals";

const mockFindOneSetting = jest.fn();
const mockFindAllSetting = jest.fn();
const mockFindOneInstitute = jest.fn();
const mockResolveTerminalIdForRequest = jest.fn();
const mockAxiosRequest = jest.fn();

jest.unstable_mockModule("../../models/index.js", () => ({
  BusinessSetting: { findOne: mockFindOneSetting, findAll: mockFindAllSetting },
  BusinessInstitute: { findOne: mockFindOneInstitute }
}));

jest.unstable_mockModule("../../integrations/lms/settings/lmsCommunicationSettingsLoader.js", () => ({
  resolveTerminalIdForRequest: mockResolveTerminalIdForRequest
}));

jest.unstable_mockModule("axios", () => ({
  default: { request: mockAxiosRequest }
}));

jest.unstable_mockModule("../../config/env.js", () => ({
  env: {
    koha: {
      transactionApiTimeoutMs: 15000,
      transactionApiBaseUrl: "http://157.173.222.158/kohatransactionapi"
    }
  }
}));

jest.unstable_mockModule("../../config/logger.js", () => ({
  logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() }
}));

const {
  enrichLookupUserPhotoFromKoha,
  fetchKohaUserPhoto,
  resolveKohaLookupUserUrl,
  resolveUsableKohaLookupUrl
} = await import("../../integrations/koha/services/kohaLookupUserPhoto.js");

describe("Koha look-up user photo enrichment", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockResolveTerminalIdForRequest.mockResolvedValue(1);
  });

  test("resolveUsableKohaLookupUrl treats 0 as disabled", () => {
    const defaultUrl = "http://157.173.222.158/kohatransactionapi/api/lookupusers.php";
    expect(resolveUsableKohaLookupUrl("0", defaultUrl)).toBeNull();
    expect(resolveUsableKohaLookupUrl(0, defaultUrl)).toBeNull();
    expect(resolveUsableKohaLookupUrl("false", defaultUrl)).toBeNull();
  });

  test("resolveUsableKohaLookupUrl treats 1 as default URL enable", () => {
    const defaultUrl = "http://157.173.222.158/kohatransactionapi/api/lookupusers.php";
    expect(resolveUsableKohaLookupUrl("1", defaultUrl)).toBe(defaultUrl);
    expect(resolveUsableKohaLookupUrl(1, defaultUrl)).toBe(defaultUrl);
  });

  test("resolveKohaLookupUserUrl uses koha_photo URL override for institute/terminal", async () => {
    mockFindAllSetting.mockResolvedValue([
      {
        id: 200,
        name: "koha_photo",
        value: "0"
      }
    ]);
    mockFindOneInstitute.mockResolvedValue({
      value: "http://157.173.222.158/kohatransactionapi/api/lookupusers.php"
    });

    const url = await resolveKohaLookupUserUrl({
      instituteId: 1,
      terminalId: 1,
      payload: { terminalid: 1 }
    });

    expect(url).toBe("http://157.173.222.158/kohatransactionapi/api/lookupusers.php");
    expect(mockFindOneInstitute).toHaveBeenCalledWith({
      where: { business_id: 200, institute_id: 1, terminal_id: 1 },
      attributes: ["value"]
    });
  });

  test("resolveKohaLookupUserUrl skips API when koha_photo is 0 for institute/terminal", async () => {
    mockFindAllSetting.mockResolvedValue([
      { id: 200, name: "koha_photo", value: "1" },
      {
        id: 183,
        name: "Koha look-up user",
        value: "http://157.173.222.158/kohatransactionapi/api/lookupusers.php"
      }
    ]);
    mockFindOneInstitute.mockResolvedValue({ value: "0" });

    const url = await resolveKohaLookupUserUrl({
      instituteId: 1,
      terminalId: 1,
      payload: { terminalid: 1 }
    });

    expect(url).toBeNull();
    expect(mockAxiosRequest).not.toHaveBeenCalled();
  });

  test("enrichLookupUserPhotoFromKoha does not call Koha when koha_photo is 0", async () => {
    mockFindAllSetting.mockResolvedValue([
      { id: 200, name: "koha_photo", value: "1" },
      {
        id: 183,
        name: "Koha look-up user",
        value: "http://157.173.222.158/kohatransactionapi/api/lookupusers.php"
      }
    ]);
    mockFindOneInstitute.mockResolvedValue({ value: "0" });

    const photo = await enrichLookupUserPhotoFromKoha({
      instituteId: 1,
      terminalId: 1,
      payload: {},
      patronId: "CQR07",
      currentPhoto: "lms-photo"
    });

    expect(photo).toBe("lms-photo");
    expect(mockAxiosRequest).not.toHaveBeenCalled();
  });

  test("enrichLookupUserPhotoFromKoha calls lookup URL when koha_photo is 1", async () => {
    mockFindAllSetting.mockResolvedValue([{ id: 200, name: "koha_photo", value: "0" }]);
    mockFindOneInstitute.mockResolvedValue({ value: "1" });
    mockFindOneSetting.mockResolvedValue({
      id: 183,
      name: "Koha look-up user",
      value: "http://157.173.222.158/kohatransactionapi/api/lookupusers.php"
    });
    // Second institute lookup is for URL setting; return null so default URL from setting row is used
    mockFindOneInstitute
      .mockResolvedValueOnce({ value: "1" })
      .mockResolvedValueOnce(null);

    mockAxiosRequest.mockResolvedValue({
      status: 200,
      data: {
        issuccess: true,
        data: { user: { patronid: "CQR07", photo: "photo-from-koha" } }
      }
    });

    const photo = await enrichLookupUserPhotoFromKoha({
      instituteId: 1,
      terminalId: 1,
      payload: {},
      patronId: "CQR07",
      currentPhoto: null
    });

    expect(photo).toBe("photo-from-koha");
    expect(mockAxiosRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "POST",
        url: "http://157.173.222.158/kohatransactionapi/api/lookupusers.php",
        data: { patronid: "CQR07" }
      })
    );
  });

  test("fetchKohaUserPhoto returns base64 photo from Koha user payload", async () => {
    mockAxiosRequest.mockResolvedValue({
      status: 200,
      data: {
        issuccess: true,
        data: {
          user: { patronid: "CQR07", photo: "iVBORw0KGgoAAAANSUhEUgAA" }
        }
      }
    });

    const result = await fetchKohaUserPhoto({
      url: "http://example.com/api/lookupusers.php",
      patronId: "CQR07"
    });

    expect(result).toEqual({ ok: true, photo: "iVBORw0KGgoAAAANSUhEUgAA" });
    expect(mockAxiosRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        method: "POST",
        url: "http://example.com/api/lookupusers.php",
        data: { patronid: "CQR07" }
      })
    );
  });

  test("fetchKohaUserPhoto returns ok with null when Koha photo is null", async () => {
    mockAxiosRequest.mockResolvedValue({
      status: 200,
      data: {
        issuccess: true,
        data: { user: { patronid: "CQR07", photo: null } }
      }
    });

    const result = await fetchKohaUserPhoto({
      url: "http://example.com/api/lookupusers.php",
      patronId: "CQR07"
    });

    expect(result).toEqual({ ok: true, photo: null });
  });

  test("enrichLookupUserPhotoFromKoha keeps current photo when Koha request fails", async () => {
    mockFindAllSetting.mockResolvedValue([
      {
        id: 200,
        name: "koha_photo",
        value: "http://example.com/api/lookupusers.php"
      }
    ]);
    mockFindOneInstitute.mockResolvedValue(null);
    mockAxiosRequest.mockResolvedValue({ status: 500, data: "error" });

    const photo = await enrichLookupUserPhotoFromKoha({
      instituteId: 1,
      terminalId: 1,
      payload: {},
      patronId: "CQR07",
      currentPhoto: "lms-photo"
    });

    expect(photo).toBe("lms-photo");
  });

  test("enrichLookupUserPhotoFromKoha sets null when Koha photo is null", async () => {
    mockFindAllSetting.mockResolvedValue([
      {
        id: 200,
        name: "koha_photo",
        value: "http://example.com/api/lookupusers.php"
      }
    ]);
    mockFindOneInstitute.mockResolvedValue(null);
    mockAxiosRequest.mockResolvedValue({
      status: 200,
      data: {
        issuccess: true,
        data: { user: { patronid: "CQR07", photo: null } }
      }
    });

    const photo = await enrichLookupUserPhotoFromKoha({
      instituteId: 1,
      terminalId: 1,
      payload: {},
      patronId: "CQR07",
      currentPhoto: "lms-photo"
    });

    expect(photo).toBeNull();
  });

  test("enrichLookupUserPhotoFromKoha keeps current photo when setting is missing", async () => {
    mockFindAllSetting.mockResolvedValue([]);

    const photo = await enrichLookupUserPhotoFromKoha({
      instituteId: 1,
      terminalId: 1,
      payload: {},
      patronId: "CQR07",
      currentPhoto: null
    });

    expect(photo).toBeNull();
    expect(mockAxiosRequest).not.toHaveBeenCalled();
  });
});
