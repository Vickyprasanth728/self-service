import { env } from "../../../config/env.js";

const DEFAULT_IDLE_MS = 120_000;

/**
 * Reuses warm LMS handler sessions (SIP connect + login) across API calls.
 * Keyed by communication type, institute, terminal, and remote endpoint.
 */
export class LmsSessionPool {
  constructor(idleMs = env.lms?.sessionIdleMs ?? DEFAULT_IDLE_MS) {
    this.idleMs = idleMs;
    this.sessions = new Map();
  }

  buildSessionKey(config, communicationType) {
    const type = String(communicationType || config.communication_type || "").toUpperCase();
    const instituteId = config.institute_id ?? "0";
    const terminalId = config.terminal_id ?? config.terminalAutoId ?? "0";

    if (type === "SIP" || type === "AUTOLIB" || type === "SOUL") {
      return `${type}:${instituteId}:${terminalId}:${config.host}:${config.port}`;
    }

    if (type === "NCIP" || type === "EGRANTALAYA") {
      const endpoint = config.ncip_url || config.host || config.base_url || "";
      return `${type}:${instituteId}:${terminalId}:${endpoint}`;
    }

    return `${type}:${instituteId}:${terminalId}`;
  }

  async invalidate(key) {
    const entry = this.sessions.get(key);
    if (!entry) {
      return;
    }

    this.sessions.delete(key);
    try {
      await entry.handler.close();
    } catch {
      /* ignore close errors while evicting stale sessions */
    }
  }

  async acquire(communicationType, config, handlerFactory) {
    const key = this.buildSessionKey(config, communicationType);
    let entry = this.sessions.get(key);

    if (entry && Date.now() - entry.lastUsed > this.idleMs) {
      await this.invalidate(key);
      entry = null;
    }

    if (!entry) {
      const handler = handlerFactory(config);
      await handler.initialize();
      await handler.login();
      entry = { handler, lastUsed: Date.now() };
      this.sessions.set(key, entry);
    } else {
      entry.lastUsed = Date.now();
    }

    return { handler: entry.handler, key };
  }

  async run(communicationType, config, handlerFactory, operation) {
    const { handler, key } = await this.acquire(communicationType, config, handlerFactory);

    try {
      return await operation(handler);
    } catch (error) {
      await this.invalidate(key);
      throw error;
    }
  }
}

export const lmsSessionPool = new LmsSessionPool();
