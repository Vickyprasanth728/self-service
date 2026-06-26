import rateLimit from "express-rate-limit";
import { env } from "../../../config/env.js";
import { failureResponse } from "../../../common/response/apiResponse.js";

export const loginRateLimit = rateLimit({
  windowMs: env.auth.loginRateLimitWindowMs,
  max: env.auth.loginRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    failureResponse(res, {
      statusCode: 429,
      code: "RATE_LIMITED",
      message: "Too many login attempts. Please try again shortly.",
      errors: []
    })
});
