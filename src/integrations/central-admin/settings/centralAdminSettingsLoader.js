import { BusinessInstitute, BusinessSetting } from "../../../models/index.js";
import { resolveTerminalIdForRequest } from "../../lms/settings/lmsCommunicationSettingsLoader.js";

export const DB_LOG_SETTING = "db_log";
export const CENTRAL_ADMIN_API_URL_SETTING = "CENTRAL_ADMIN_API_URL";

const CACHE_TTL_MS = 60_000;
const cache = new Map();

export const shouldSyncToCentralAdmin = (dbLog) =>
  String(dbLog ?? "")
    .trim()
    .toLowerCase() === "both";

export const invalidateCentralAdminSettingsCache = () => {
  cache.clear();
};

const isNonEmptyOverride = (value) =>
  value !== null && value !== undefined && String(value).trim() !== "";

const resolveSettingValue = async ({ settingName, instituteId, terminalId }) => {
  const setting = await BusinessSetting.findOne({
    where: { name: settingName, status: true },
    attributes: ["id", "value"]
  });

  if (!setting) {
    return { found: false, value: "" };
  }

  let value = setting.value ?? "";
  if (terminalId) {
    const override = await BusinessInstitute.findOne({
      where: {
        business_id: setting.id,
        institute_id: instituteId,
        terminal_id: terminalId
      },
      attributes: ["value"]
    });
    if (override && isNonEmptyOverride(override.value)) {
      value = override.value;
    }
  }

  return { found: true, value: value == null ? "" : String(value) };
};

/**
 * Resolve db_log + CENTRAL_ADMIN_API_URL for institute/terminal.
 * Non-empty businessinstitute override wins; else global businesssettings default.
 */
export const loadCentralAdminRuntimeSettings = async ({
  instituteId,
  terminalId = null,
  payload = {}
} = {}) => {
  const resolvedTerminalId = await resolveTerminalIdForRequest(payload, instituteId, terminalId);
  const cacheKey = `${instituteId}:${resolvedTerminalId ?? "none"}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.settings;
  }

  const [dbLogResult, apiUrlResult] = await Promise.all([
    resolveSettingValue({
      settingName: DB_LOG_SETTING,
      instituteId,
      terminalId: resolvedTerminalId
    }),
    resolveSettingValue({
      settingName: CENTRAL_ADMIN_API_URL_SETTING,
      instituteId,
      terminalId: resolvedTerminalId
    })
  ]);

  const settings = {
    dbLog: dbLogResult.found ? dbLogResult.value : "",
    dbLogFound: dbLogResult.found,
    apiUrl: apiUrlResult.found ? apiUrlResult.value.trim() : "",
    terminalId: resolvedTerminalId
  };

  cache.set(cacheKey, { settings, expiresAt: Date.now() + CACHE_TTL_MS });
  return settings;
};
