import rateLimit from "express-rate-limit";
import { env } from "../../../config/env.js";

export const forgotPasswordRateLimit = rateLimit({
  windowMs: env.auth.loginRateLimitWindowMs,
  max: env.auth.loginRateLimitMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) =>
    res.status(429).json({
      status: false,
      message: "Too many password reset attempts. Please try again shortly."
    })
});
