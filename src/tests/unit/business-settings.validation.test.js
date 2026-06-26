import { validateValueForDataType } from "../../common/validators/cve/typeValidators.js";
import { commonValidationEngine } from "../../common/validators/cve/validationEngine.js";

describe("business settings value validation", () => {
  it("accepts numeric value when data_type is number", () => {
    expect(validateValueForDataType("value", 122, "number")).toEqual({ valid: true });
  });

  it("accepts numeric string when data_type is number", () => {
    expect(validateValueForDataType("value", "122", "number")).toEqual({ valid: true });
  });

  it("rejects non-numeric value when data_type is number", () => {
    expect(validateValueForDataType("value", "abc", "number").valid).toBe(false);
  });

  it("accepts boolean value when data_type is boolean", async () => {
    await expect(
      commonValidationEngine.validateValueByDataType({
        data_type: "boolean",
        value: true
      })
    ).resolves.toBeUndefined();
  });

  it("accepts json object when data_type is json", async () => {
    await expect(
      commonValidationEngine.validateValueByDataType({
        data_type: "json",
        value: { enabled: true }
      })
    ).resolves.toBeUndefined();
  });

  it("rejects number value when data_type is string", () => {
    expect(validateValueForDataType("value", 122, "string").valid).toBe(false);
  });
});
