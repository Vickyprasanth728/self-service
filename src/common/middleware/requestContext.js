import crypto from "crypto";
import { env } from "../../config/env.js";

const normalizeRequestId = (value) => {
  const id = String(value ?? "").trim();
  if (!id || id.length > 64) {
    return crypto.randomUUID();
  }
  return id;
};

/**
 * Assigns a request id for log correlation (header: x-request-id).
 */
export const requestContext = (req, res, next) => {
  const incoming =
    req.headers["x-request-id"] ||
    req.headers["x-correlation-id"] ||
    req.headers["request-id"];

  req.requestId = normalizeRequestId(incoming);
  res.setHeader("X-Request-Id", req.requestId);

  if (env.logging.includeIp) {
    req.clientIp =
      req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() ||
      req.ip ||
      req.socket?.remoteAddress ||
      "";
  }

  next();
};
