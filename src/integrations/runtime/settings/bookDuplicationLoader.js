import { BusinessInstitute, BusinessSetting } from "../../../models/index.js";
import { resolveTerminalIdForRequest } from "../../lms/settings/lmsCommunicationSettingsLoader.js";

export const BLOCK_DUPLICATE_BOOK_UID_SETTING = "Block_Duplicate_Book_Uid";

const CACHE_TTL_MS = 60_000;
const cache = new Map();

const isTruthySettingValue = (value) => {
  if (value === null || value === undefined || value === "") {
    return false;
  }
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return value === 1;
  }
  const normalized = String(value).trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes" || normalized === "on";
};

export const invalidateBookDuplicationCache = () => {
  cache.clear();
};

/**
 * Opt-in flag: missing setting → disabled.
 * Override: institute+terminal businessinstitute value; empty/null → global default.
 */
export const isBookDuplicationEnabled = async ({
  instituteId,
  terminalId = null,
  payload = {}
} = {}) => {
  const resolvedTerminalId = await resolveTerminalIdForRequest(payload, instituteId, terminalId);
  const cacheKey = `${instituteId}:${resolvedTerminalId ?? "none"}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.enabled;
  }

  const setting = await BusinessSetting.findOne({
    where: { name: BLOCK_DUPLICATE_BOOK_UID_SETTING, status: true },
    attributes: ["id", "value"]
  });

  if (!setting) {
    cache.set(cacheKey, { enabled: false, expiresAt: Date.now() + CACHE_TTL_MS });
    return false;
  }

  let value = setting.value;
  if (resolvedTerminalId) {
    const override = await BusinessInstitute.findOne({
      where: {
        business_id: setting.id,
        institute_id: instituteId,
        terminal_id: resolvedTerminalId
      },
      attributes: ["value"]
    });
    if (
      override &&
      override.value !== null &&
      override.value !== undefined &&
      String(override.value).trim() !== ""
    ) {
      value = override.value;
    }
  }

  const enabled = isTruthySettingValue(value);
  cache.set(cacheKey, { enabled, expiresAt: Date.now() + CACHE_TTL_MS });
  return enabled;
};
