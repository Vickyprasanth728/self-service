import { logger } from "../../config/logger.js";
import { env } from "../../config/env.js";
import { fileLog } from "../logging/selfserviceFileLog.js";
import { shouldSkipApiAccessLog } from "../logging/logPaths.js";
import { redactObjectForLog, redactUrlForLog } from "../logging/redactSensitive.js";

const safeSerialize = (value) => {
  try {
    return JSON.stringify(redactObjectForLog(value));
  } catch {
    return "[unserializable-response]";
  }
};

export const responseLogger = (req, res, next) => {
  const startedAt = Date.now();
  let responseBody;

  const originalJson = res.json.bind(res);
  const originalSend = res.send.bind(res);

  res.json = (body) => {
    responseBody = body;
    return originalJson(body);
  };

  res.send = (body) => {
    responseBody = body;
    return originalSend(body);
  };

  res.on("finish", () => {
    const durationMs = Date.now() - startedAt;
    const logPath = redactUrlForLog(req.originalUrl);
    const skipFileLog = shouldSkipApiAccessLog(req.originalUrl);
    const isSlow = durationMs >= env.logging.slowRequestMs;
    const statusCode = res.statusCode;

    const meta = {
      requestId: req.requestId,
      durationMs,
      userId: req.auth?.userid,
      clientIp: req.clientIp,
      slow: isSlow
    };

    if (!skipFileLog) {
      void fileLog.writeApi(req.method, logPath, statusCode, meta);
    }

    if (isSlow) {
      logger.warn("Slow API request", {
        requestId: req.requestId,
        method: req.method,
        path: logPath,
        statusCode,
        durationMs,
        userId: req.auth?.userid
      });
      if (!skipFileLog) {
        void fileLog.writeError(
          `Slow API ${req.method} ${logPath} → ${statusCode} (${durationMs}ms) req=${req.requestId}`
        );
      }
    }

    if (statusCode >= 500) {
      void fileLog.writeError(
        `API ${req.method} ${logPath} → ${statusCode} (${durationMs}ms) req=${req.requestId}`
      );
    }

    logger.info("API response", {
      requestId: req.requestId,
      method: req.method,
      path: logPath,
      statusCode,
      durationMs,
      userId: req.auth?.userid,
      response:
        statusCode >= 400 && responseBody !== undefined
          ? typeof responseBody === "string"
            ? responseBody.slice(0, 500)
            : safeSerialize(responseBody).slice(0, 500)
          : undefined
    });
  });

  next();
};
