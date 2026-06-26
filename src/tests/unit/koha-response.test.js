import { assertKohaSuccess, toSuccessPayload } from "../../integrations/koha/utils/kohaResponse.js";

describe("kohaResponse", () => {
  it("maps successful Koha payload", () => {
    const data = assertKohaSuccess({ issuccess: true, data: { days: 30 } });
    expect(data).toEqual({ days: 30 });
    expect(toSuccessPayload(data)).toEqual({ status: true, data: { days: 30 } });
  });

  it("throws when Koha reports failure", () => {
    expect(() => assertKohaSuccess({ issuccess: false, message: "Invalid" })).toThrow(/invalid/i);
  });
});
