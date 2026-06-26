import { monthlyFileLogger } from "./monthlyFileLogger.js";
import {
  buildPrefixedLine,
  buildReceivedLine,
  buildSentLine,
  formatLegacyDate,
  LEGACY_SEPARATOR
} from "./legacyLogFormat.js";

/**
 * Self Service file logs (month folders under LOG_DIR):
 * - logs/YYYY_MM/ServLog.txt — SIP/NCIP transport only (SOCKETS, SENT, RCVD)
 * - logs/YYYY_MM/GenLog.txt — general application (API, DB, startup)
 * - logs/YYYY_MM/ErrLog.txt — errors and warnings
 * - logs/YYYY_MM/CentralAdminLog.txt — Central Admin transaction sync
 */
export const fileLog = {
  isEnabled: () => monthlyFileLogger.enabled,

  writeGeneral: (message) => monthlyFileLogger.writeGeneral(message),

  writeError: (message, options) => monthlyFileLogger.writeError(message, options),

  writeCentralAdmin: (message, date) => monthlyFileLogger.writeCentralAdmin(message, date),

  writeSocket: (message, date = new Date()) => {
    const ts = formatLegacyDate(date);
    return monthlyFileLogger.writeServer(`SOCKETS: ( ${ts}) ${message}`, date);
  },

  writeSent: (payload, date = new Date()) =>
    monthlyFileLogger.writeServerRaw(buildSentLine(payload, date), date),

  writeReceived: (payload, date = new Date()) =>
    monthlyFileLogger.writeServerRaw(buildReceivedLine(payload, date), date),

  writeApi: (method, path, statusCode, meta = {}, date = new Date()) => {
    const parts = [`API: ${method} ${path} → ${statusCode}`];
    if (meta.requestId) {
      parts.push(`req=${meta.requestId}`);
    }
    if (meta.durationMs !== undefined) {
      parts.push(`${meta.durationMs}ms`);
    }
    if (meta.userId) {
      parts.push(`user=${meta.userId}`);
    }
    if (meta.clientIp) {
      parts.push(`ip=${meta.clientIp}`);
    }
    if (meta.slow) {
      parts.push("SLOW");
    }
    return monthlyFileLogger.writeGeneral(parts.join(" "), date);
  },

  writeNcipSent: (summary, date = new Date()) =>
    monthlyFileLogger.writeServer(`NCIP SENT: ${summary}`, date),

  writeNcipReceived: (summary, date = new Date()) =>
    monthlyFileLogger.writeServer(`NCIP RCVD: ${summary}`, date),

  writeStartup: (port) =>
    monthlyFileLogger.writeGeneral(`Self Service backend started on port ${port}`),

  writeShutdown: (reason = "shutdown") =>
    monthlyFileLogger.writeGeneral(`Self Service backend stopping: ${reason}`),

  async beginTransportSession(label, host, port) {
    await monthlyFileLogger.writeSeparator();
    await fileLog.writeSocket(`Connecting to ${label} ${host}:${port}`);
  },

  async logTransportConnected(label, host, port) {
    await fileLog.writeSocket(`Connected to ${label} ${host}:${port}`);
  },

  async endTransportSession(label) {
    await fileLog.writeSocket(`Closing connection to ${label}`);
    await fileLog.writeSocket(`Connection to ${label} is closed`);
    await monthlyFileLogger.writeSeparator();
  },

  LEGACY_SEPARATOR,
  buildPrefixedLine
};
