import { env } from "../../../config/env.js";

/** Peripheral env only — live sync gate/URL come from businesssettings / businessinstitute. */
export const centralAdminConfig = {
  timeoutMs: Number(env.centralAdmin?.timeoutMs || 15000),
  syncAsync: env.centralAdmin?.syncAsync !== false
};
