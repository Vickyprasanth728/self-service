import { commonValidationEngine } from "../../common/validators/cve/validationEngine.js";

describe("users field validation", () => {
  const rules = {
    email: { format: "email" },
    mobileno: { minLength: 10, maxLength: 10, pattern: "^\\d{10}$" },
    image: { maxLength: 2000 }
  };

  it("accepts valid optional contact fields", async () => {
    await expect(
      commonValidationEngine.validateFieldRules(
        {
          email: "user@example.com",
          mobileno: "9344002002",
          image: "https://cdn.example.com/avatar.png"
        },
        rules
      )
    ).resolves.toBeUndefined();
  });

  it("rejects invalid email format", async () => {
    await expect(
      commonValidationEngine.validateFieldRules({ email: "not-an-email" }, rules)
    ).rejects.toMatchObject({
      message: "Invalid email format"
    });
  });

  it("rejects invalid mobileno length", async () => {
    await expect(
      commonValidationEngine.validateFieldRules({ mobileno: "12345" }, rules)
    ).rejects.toMatchObject({
      message: "mobileno must be at least 10 characters, mobileno format is invalid"
    });
  });

  it("rejects missing mandatory email and mobileno", async () => {
    await expect(
      commonValidationEngine.validateMandatory(
        {
          username: "demo",
          password: "secret",
          role_id: 1,
          status: true
        },
        ["username", "password", "role_id", "status", "email", "mobileno"]
      )
    ).rejects.toMatchObject({
      message: "email is required, mobileno is required"
    });
  });
});
