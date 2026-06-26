import {
  formatBusinessInstituteStoredValue,
  normalizeBooleanInstituteValue,
  normalizeBooleanSettingValue
} from "../../common/utils/businessSettingValue.js";

describe("business setting value normalization", () => {
  it("stores businesssettings boolean as true/false strings", () => {
    expect(normalizeBooleanSettingValue(true)).toBe("true");
    expect(normalizeBooleanSettingValue(0)).toBe("false");
    expect(normalizeBooleanSettingValue("1")).toBe("true");
  });

  it("stores businessinstitute boolean as 0/1 strings", () => {
    expect(normalizeBooleanInstituteValue(true)).toBe("1");
    expect(normalizeBooleanInstituteValue(false)).toBe("0");
    expect(normalizeBooleanInstituteValue("true")).toBe("1");
    expect(normalizeBooleanInstituteValue("false")).toBe("0");
  });

  it("formats businessinstitute values by data_type", () => {
    expect(formatBusinessInstituteStoredValue(true, "boolean")).toBe("1");
    expect(formatBusinessInstituteStoredValue("false", "boolean")).toBe("0");
    expect(formatBusinessInstituteStoredValue(122, "number")).toBe("122");
  });
});
