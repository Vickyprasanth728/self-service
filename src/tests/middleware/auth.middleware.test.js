import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { AppError } from "../../common/errors/AppError.js";

describe("authenticate middleware", () => {
  it("decodes access token with configured secret", () => {
    const token = jwt.sign({ userid: 1, role_id: 2, username: "u" }, env.auth.accessTokenSecret, { expiresIn: "5m" });
    const decoded = jwt.verify(token, env.auth.accessTokenSecret);
    expect(decoded.userid).toBe(1);
  });

  it("builds app error for unauthorized case", () => {
    const err = new AppError({ statusCode: 401, code: "UNAUTHORIZED", message: "Missing token" });
    expect(err.statusCode).toBe(401);
  });
});
