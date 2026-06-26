import { redactObjectForLog, redactSensitiveText, redactUrlForLog } from "../../common/logging/redactSensitive.js";

describe("redactSensitive", () => {
  test("redacts password fields in JSON text", () => {
    const input = '{"username":"admin","password":"secret123"}';
    expect(redactSensitiveText(input)).toContain('"password":"***"');
    expect(redactSensitiveText(input)).not.toContain("secret123");
  });

  test("redacts SIP password segments", () => {
    const input = "COSIP1|CPsecret|AY1";
    expect(redactSensitiveText("sipPassword=abc123")).toBe("sipPassword=***");
  });

  test("redacts query string tokens", () => {
    expect(redactUrlForLog("/api/v1/auth/refresh?token=abc123")).toContain("token=***");
  });

  test("redacts object keys", () => {
    expect(redactObjectForLog({ password: "x", username: "sam" })).toEqual({
      password: "***",
      username: "sam"
    });
  });
});
