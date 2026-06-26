import { assertRuntimeTransactionContext } from "../../modules/transactions/validators/runtimeTransactionValidator.js";
import { AppError } from "../../common/errors/AppError.js";

describe("assertRuntimeTransactionContext", () => {
  it("returns trimmed branch, system, and university", () => {
    expect(
      assertRuntimeTransactionContext({
        branch: " Central Library ",
        system: " Self Service -4 ",
        university: " SRM "
      })
    ).toEqual({
      branch: "Central Library",
      system: "Self Service -4",
      university: "SRM"
    });
  });

  it("requires branch", () => {
    expect(() =>
      assertRuntimeTransactionContext({ system: "Self Service -4", university: "SRM" })
    ).toThrow(AppError);
  });

  it("requires system", () => {
    expect(() =>
      assertRuntimeTransactionContext({ branch: "Central Library", university: "SRM" })
    ).toThrow(AppError);
  });

  it("requires university", () => {
    expect(() =>
      assertRuntimeTransactionContext({ branch: "Central Library", system: "Self Service -4" })
    ).toThrow(AppError);
  });
});
