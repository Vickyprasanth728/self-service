import { validateNewArrivalsBody, validateTopUsersBody } from "../../modules/home/validators/homeValidator.js";

describe("homeValidator", () => {
  it("validates top users body", () => {
    expect(validateTopUsersBody({ month: 4, year: 2026, limit: 10 })).toEqual({
      month: 4,
      year: 2026,
      limit: 10
    });
  });

  it("rejects invalid month", () => {
    expect(() => validateTopUsersBody({ month: 13, year: 2026, limit: 10 })).toThrow(/month/i);
  });

  it("validates new arrivals body", () => {
    expect(validateNewArrivalsBody({ days: 30 })).toEqual({ days: 30 });
  });

  it("rejects invalid days", () => {
    expect(() => validateNewArrivalsBody({ days: 0 })).toThrow(/days/i);
  });
});
