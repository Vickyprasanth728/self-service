import { readFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const dataDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "data");

const readJson = (filename) =>
  JSON.parse(readFileSync(path.join(dataDir, filename), "utf8"));

/** Default kiosk screen definitions (array of screens). */
export const DEFAULT_SCREEN_CONFIG = readJson("defaultScreenConfig.json");

/** Default kiosk flow definitions (array of flows). */
export const DEFAULT_FLOW_CONFIG = readJson("defaultFlowConfig.json");

export const DEFAULT_SCREEN_CONFIG_JSON = JSON.stringify(DEFAULT_SCREEN_CONFIG);
export const DEFAULT_FLOW_CONFIG_JSON = JSON.stringify(DEFAULT_FLOW_CONFIG);

const PLACEHOLDER_SCREEN = JSON.stringify({ screenId: "default", components: [] });
const PLACEHOLDER_FLOW = JSON.stringify({ flowId: "default", steps: [], transitions: {} });

export const isPlaceholderScreenConfig = (value) => {
  if (value == null || value === "") {
    return true;
  }
  const raw = typeof value === "string" ? value : JSON.stringify(value);
  if (raw === PLACEHOLDER_SCREEN) {
    return true;
  }
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return !Array.isArray(parsed) && parsed?.screenId === "default";
  } catch {
    return false;
  }
};

export const isPlaceholderFlowConfig = (value) => {
  if (value == null || value === "") {
    return true;
  }
  const raw = typeof value === "string" ? value : JSON.stringify(value);
  if (raw === PLACEHOLDER_FLOW) {
    return true;
  }
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value;
    return !Array.isArray(parsed) && parsed?.flowId === "default";
  } catch {
    return false;
  }
};
