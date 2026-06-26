import { jest } from "@jest/globals";

const mockBusinessSettingFindAll = jest.fn();
const mockBusinessInstituteFindAll = jest.fn();
const mockFindByPk = jest.fn();

jest.unstable_mockModule("../../models/index.js", () => ({
  BusinessSetting: { findAll: mockBusinessSettingFindAll },
  BusinessInstitute: { findAll: mockBusinessInstituteFindAll },
  Institute: { findByPk: mockFindByPk },
  Terminal: { findByPk: mockFindByPk }
}));

const { getKioskPassword } = await import(
  "../../modules/settings/services/settingsPasswordService.js"
);

describe("settingsPasswordService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns university, branch, and system with business-setting overrides", async () => {
    mockFindByPk
      .mockResolvedValueOnce({ id: 2, name: "SRM University", status: true })
      .mockResolvedValueOnce({
        id: 5,
        name: "Self Service -4",
        institute_id: 2,
        status: true
      });

    mockBusinessSettingFindAll.mockResolvedValue([
      { id: 1, name: "kiosk_password", value: "0000", data_type: "number" },
      { id: 2, name: "university", value: "Default Uni", data_type: "string" },
      { id: 3, name: "branch", value: "Default Branch", data_type: "string" },
      { id: 4, name: "system", value: "Default System", data_type: "string" },
      { id: 5, name: "card_reader_type", value: "RFID", data_type: "string" }
    ]);

    mockBusinessInstituteFindAll.mockResolvedValue([
      { business_id: 1, value: "4511" },
      { business_id: 2, value: "SRM" },
      { business_id: 3, value: "Central Library" },
      { business_id: 4, value: "Kiosk-5" },
      { business_id: 5, value: "barcode" }
    ]);

    const result = await getKioskPassword({ institute_id: "2", terminal_id: "5" });

    expect(result).toEqual({
      status: true,
      data: {
        kiosk_password: 4511,
        university: "SRM",
        branch: "Central Library",
        system: "Kiosk-5",
        card_reader_type: "barcode"
      }
    });
  });

  it("uses businesssettings default for card_reader_type when terminal override is absent", async () => {
    mockFindByPk
      .mockResolvedValueOnce({ id: 2, name: "SRM University", status: true })
      .mockResolvedValueOnce({
        id: 5,
        name: "Self Service -4",
        institute_id: 2,
        status: true
      });

    mockBusinessSettingFindAll.mockResolvedValue([
      { id: 1, name: "kiosk_password", value: "0000", data_type: "number" },
      { id: 5, name: "card_reader_type", value: "RFID", data_type: "string" }
    ]);

    mockBusinessInstituteFindAll.mockResolvedValue([{ business_id: 1, value: "4511" }]);

    const result = await getKioskPassword({ institute_id: "2", terminal_id: "5" });

    expect(result.data.card_reader_type).toBe("RFID");
  });

  it("falls back to institute and terminal names when context settings are missing", async () => {
    mockFindByPk
      .mockResolvedValueOnce({ id: 2, name: "SRM University", status: true })
      .mockResolvedValueOnce({
        id: 5,
        name: "Self Service -4",
        institute_id: 2,
        status: true
      });

    mockBusinessSettingFindAll.mockResolvedValue([
      { id: 1, name: "kiosk_password", value: "0000", data_type: "number" }
    ]);

    mockBusinessInstituteFindAll.mockResolvedValue([{ business_id: 1, value: "4511" }]);

    const result = await getKioskPassword({ institute_id: "2", terminal_id: "5" });

    expect(result.data).toEqual({
      kiosk_password: 4511,
      university: "SRM University",
      branch: "SRM University",
      system: "Self Service -4",
      card_reader_type: null
    });
  });
});
