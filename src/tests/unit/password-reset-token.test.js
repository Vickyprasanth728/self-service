import { createPasswordResetToken, hashPasswordResetToken } from "../../modules/auth/utils/passwordResetToken.js";

describe("password reset token utils", () => {
  it("creates a raw token and matching hash", () => {
    const { token, tokenHash } = createPasswordResetToken();
    expect(token).toHaveLength(64);
    expect(hashPasswordResetToken(token)).toBe(tokenHash);
  });
});
