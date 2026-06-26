import { shouldSkipApiAccessLog } from "../../common/logging/logPaths.js";

describe("log path filters", () => {
  test("skips health and static paths", () => {
    expect(shouldSkipApiAccessLog("/api/v1/isrunning")).toBe(true);
    expect(shouldSkipApiAccessLog("/api/v1/health")).toBe(true);
    expect(shouldSkipApiAccessLog("/api/v1/uploads/users/1.png")).toBe(true);
  });

  test("logs business API paths", () => {
    expect(shouldSkipApiAccessLog("/api/v1/auth/login")).toBe(false);
    expect(shouldSkipApiAccessLog("/api/v1/runtime/checkout")).toBe(false);
  });
});
