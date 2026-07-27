import axios from "axios";
import { Op } from "sequelize";
import { BusinessInstitute, BusinessSetting } from "../../../models/index.js";
import { env } from "../../../config/env.js";
import { logger } from "../../../config/logger.js";
import { resolveTerminalIdForRequest } from "../../lms/settings/lmsCommunicationSettingsLoader.js";

/** Boolean enable/disable flag in businesssettings / businessinstitute. */
export const KOHA_PHOTO_SETTING_NAME = "koha_photo";

/** Optional URL override setting (legacy / display name). */
export const KOHA_LOOKUP_USER_SETTING_NAME = "Koha look-up user";

const KOHA_PHOTO_SETTING_ALIASES = [KOHA_PHOTO_SETTING_NAME, "Koha photo", KOHA_LOOKUP_USER_SETTING_NAME];

const LOOKUP_USERS_PATH = "/api/lookupusers.php";

const FALSEY_SETTING_VALUES = new Set(["0", "false", "no", "off"]);
const TRUTHY_FLAG_VALUES = new Set(["1", "true", "yes", "on"]);

const normalizePhoto = (value) => {
  if (value === null || value === undefined) {
    return null;
  }
  const text = String(value).trim();
  return text || null;
};

const extractPhotoFromKohaResponse = (response) => {
  if (!response || typeof response !== "object") {
    return null;
  }

  const data = response.data && typeof response.data === "object" ? response.data : response;
  const user = data?.user && typeof data.user === "object" ? data.user : data;

  return normalizePhoto(user?.photo ?? data?.photo ?? response?.photo);
};

const isHttpUrl = (value) => /^https?:\/\//i.test(String(value ?? "").trim());

const isFalsySettingValue = (value) => {
  if (value === null || value === undefined) {
    return false;
  }
  if (typeof value === "number") {
    return value === 0;
  }
  if (typeof value === "boolean") {
    return value === false;
  }
  const normalized = String(value).trim().toLowerCase();
  return FALSEY_SETTING_VALUES.has(normalized);
};

const isTruthyFlagValue = (value) => {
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
  return TRUTHY_FLAG_VALUES.has(normalized);
};

const buildEnvLookupUsersUrl = () => {
  const base = String(env.koha?.transactionApiBaseUrl || "")
    .trim()
    .replace(/\/$/, "");
  if (!base) {
    return null;
  }
  const withProtocol = /^https?:\/\//i.test(base) ? base : `http://${base}`;
  return `${withProtocol.replace(/\/$/, "")}${LOOKUP_USERS_PATH}`;
};

/**
 * Resolve a usable Koha lookupusers URL from a setting / institute override value.
 * businessinstitute stores "0" to disable photo lookup for that institute+terminal.
 * "1" enables the provided default URL; an http(s) value is used as-is.
 */
export const resolveUsableKohaLookupUrl = (rawValue, defaultUrl = null) => {
  if (rawValue === null || rawValue === undefined) {
    return isHttpUrl(defaultUrl) ? String(defaultUrl).trim() : null;
  }

  if (typeof rawValue === "number") {
    if (rawValue === 0) {
      return null;
    }
    if (rawValue === 1) {
      return isHttpUrl(defaultUrl) ? String(defaultUrl).trim() : null;
    }
  }

  const normalized = String(rawValue).trim();
  if (!normalized) {
    return isHttpUrl(defaultUrl) ? String(defaultUrl).trim() : null;
  }

  const lowered = normalized.toLowerCase();
  if (FALSEY_SETTING_VALUES.has(lowered)) {
    return null;
  }

  if (TRUTHY_FLAG_VALUES.has(lowered)) {
    return isHttpUrl(defaultUrl) ? String(defaultUrl).trim() : null;
  }

  return isHttpUrl(normalized) ? normalized : null;
};

const resolveSettingRowValue = async ({ setting, instituteId, terminalId = null, payload = {} }) => {
  if (!setting) {
    return null;
  }

  const resolvedTerminalId = await resolveTerminalIdForRequest(payload, instituteId, terminalId);
  if (!resolvedTerminalId) {
    return setting.value;
  }

  const override = await BusinessInstitute.findOne({
    where: {
      business_id: Number(setting.id),
      institute_id: Number(instituteId),
      terminal_id: Number(resolvedTerminalId)
    },
    attributes: ["value"]
  });

  if (override) {
    return override.value;
  }

  return setting.value;
};

const findKohaPhotoSetting = async () => {
  const settings = await BusinessSetting.findAll({
    where: { name: { [Op.in]: KOHA_PHOTO_SETTING_ALIASES }, status: true },
    attributes: ["id", "name", "value"]
  });

  if (!settings.length) {
    return null;
  }

  const byName = new Map(settings.map((row) => [row.name, row]));
  for (const name of KOHA_PHOTO_SETTING_ALIASES) {
    if (byName.has(name)) {
      return byName.get(name);
    }
  }
  return settings[0];
};

const findLookupUrlSetting = async () =>
  BusinessSetting.findOne({
    where: { name: KOHA_LOOKUP_USER_SETTING_NAME, status: true },
    attributes: ["id", "name", "value"]
  });

const resolveDefaultLookupUrl = async ({ instituteId, terminalId, payload, photoSettingValue }) => {
  if (isHttpUrl(photoSettingValue)) {
    return String(photoSettingValue).trim();
  }

  const urlSetting = await findLookupUrlSetting();
  if (urlSetting) {
    const urlValue = await resolveSettingRowValue({
      setting: urlSetting,
      instituteId,
      terminalId,
      payload
    });
    if (isHttpUrl(urlValue)) {
      return String(urlValue).trim();
    }
    if (isHttpUrl(urlSetting.value)) {
      return String(urlSetting.value).trim();
    }
  }

  return buildEnvLookupUsersUrl();
};

/**
 * Resolve Koha photo lookup URL for institute/terminal.
 * Gate is `koha_photo` in businessinstitute:
 * - "0" → do not call lookupusers.php
 * - "1" → call using URL setting / env default
 * - http(s) URL → call that URL
 */
export const resolveKohaLookupUserUrl = async ({ instituteId, terminalId = null, payload = {} }) => {
  const photoSetting = await findKohaPhotoSetting();
  if (!photoSetting) {
    return null;
  }

  const resolvedValue = await resolveSettingRowValue({
    setting: photoSetting,
    instituteId,
    terminalId,
    payload
  });

  // Explicit disable for this institute/terminal (or global default "0").
  if (isFalsySettingValue(resolvedValue)) {
    return null;
  }

  if (isHttpUrl(resolvedValue)) {
    return String(resolvedValue).trim();
  }

  // Enabled via "1"/true, or empty with a URL-capable default on the same row.
  const defaultUrl = await resolveDefaultLookupUrl({
    instituteId,
    terminalId,
    payload,
    photoSettingValue: photoSetting.value
  });

  if (isTruthyFlagValue(resolvedValue)) {
    return isHttpUrl(defaultUrl) ? defaultUrl : null;
  }

  // No override row / empty value: only call when the setting default itself is a URL or truthy+default URL.
  return resolveUsableKohaLookupUrl(resolvedValue, defaultUrl);
};

/**
 * POST to the configured Koha lookupusers URL and return photo result.
 * `{ ok: true, photo }` on a usable Koha response; `{ ok: false }` on transport/API failure.
 */
export const fetchKohaUserPhoto = async ({ url, patronId }) => {
  const endpoint = String(url || "").trim();
  const normalizedPatronId = String(patronId || "").trim();

  if (!endpoint || !normalizedPatronId) {
    return { ok: false, photo: null };
  }

  const timeoutMs = Number(env.koha?.transactionApiTimeoutMs || 15000);

  try {
    const response = await axios.request({
      method: "POST",
      url: endpoint,
      data: { patronid: normalizedPatronId },
      timeout: timeoutMs,
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json"
      },
      validateStatus: () => true
    });

    if (response.status >= 400) {
      logger.warn("Koha photo look-up request failed", {
        status: response.status,
        patronId: normalizedPatronId
      });
      return { ok: false, photo: null };
    }

    let body = response.data;
    if (typeof body === "string") {
      try {
        body = JSON.parse(body);
      } catch {
        return { ok: false, photo: null };
      }
    }

    if (body?.issuccess === false) {
      return { ok: false, photo: null };
    }

    return { ok: true, photo: extractPhotoFromKohaResponse(body) };
  } catch (error) {
    logger.warn("Koha photo look-up request error", {
      patronId: normalizedPatronId,
      error: error.message
    });
    return { ok: false, photo: null };
  }
};

/**
 * Enrich lookupUser photo from Koha only when `koha_photo` is enabled for institute/terminal.
 * - koha_photo missing / "0" → keep current photo (no API call)
 * - Koha success with photo → return that photo
 * - Koha success with null photo → return null
 * - Koha request failure → keep current photo (do not break lookupuser)
 */
export const enrichLookupUserPhotoFromKoha = async ({
  instituteId,
  terminalId = null,
  payload = {},
  patronId,
  currentPhoto = null
}) => {
  const normalizedCurrent = normalizePhoto(currentPhoto);
  const url = await resolveKohaLookupUserUrl({ instituteId, terminalId, payload });
  if (!url) {
    return normalizedCurrent;
  }

  const result = await fetchKohaUserPhoto({
    url,
    patronId: patronId || payload?.uid || payload?.patronid
  });

  if (!result.ok) {
    return normalizedCurrent;
  }

  return result.photo;
};
