import winston from "winston";
import { fileLog } from "./selfserviceFileLog.js";
import { redactSensitiveText } from "./redactSensitive.js";

const serializeMeta = (info) => {
  const { level, message, timestamp, stack, service, ...rest } = info;
  void level;
  void timestamp;
  void service;

  const keys = Object.keys(rest).filter((k) => rest[k] !== undefined && rest[k] !== "");
  if (!keys.length) {
    return String(message ?? "");
  }

  try {
    return `${message} ${JSON.stringify(rest)}`;
  } catch {
    return String(message ?? "");
  }
};

/**
 * Mirrors winston levels into GenLog (info+) and ErrLog (warn/error).
 */
export class WinstonMonthlyFileTransport extends winston.Transport {
  constructor(options = {}) {
    super({ ...options, level: options.level || "debug" });
  }

  log(info, callback) {
    setImmediate(() => this.emit("logged", info));

    if (!fileLog.isEnabled()) {
      callback();
      return;
    }

    const level = info.level;
    const line =
      level === "error" || level === "warn"
        ? redactSensitiveText(serializeMeta(info))
        : redactSensitiveText(String(info.message ?? ""));

    if (level === "error" || level === "warn") {
      void fileLog.writeError(line, { stack: info.stack });
    } else {
      void fileLog.writeGeneral(line);
    }

    callback();
  }
}
