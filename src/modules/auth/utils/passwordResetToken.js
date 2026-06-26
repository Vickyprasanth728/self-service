import crypto from "crypto";

export const createPasswordResetToken = () => {
  const token = crypto.randomBytes(32).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  return { token, tokenHash };
};

export const hashPasswordResetToken = (token) =>
  crypto.createHash("sha256").update(String(token)).digest("hex");
