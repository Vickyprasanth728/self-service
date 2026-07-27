import { BusinessInstitute, BusinessSetting } from "../../../models/index.js";
import { resolveTerminalIdForInstitute } from "../../lms/settings/lmsCommunicationSettingsLoader.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

export const SERVER_TIMEOUT_SETTING_NAME = "server_timeout";
export const DEFAULT_SERVER_TIMEOUT_SECONDS = 20;

const CACHE_TTL_MS = 60_000;
const cache = new Map();

export const invalidateServerTimeoutCache = () => {
  cache.clear();
};

const resolveOverrideValue = (overrideValue, defaultValue) => {
  if (overrideValue === null || overrideValue === undefined) {
    return String(defaultValue ?? "").trim();
  }
  const trimmed = String(overrideValue).trim();
  if (!trimmed) {
    return String(defaultValue ?? "").trim();
  }
  return trimmed;
};

const toPositiveSeconds = (value, fallback = DEFAULT_SERVER_TIMEOUT_SECONDS) => {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
};

/**
 * Load effective server_timeout seconds for institute + terminal.
 * Missing / invalid values fall back to DEFAULT_SERVER_TIMEOUT_SECONDS (20).
 */
export const loadServerTimeoutSeconds = async ({ instituteId, terminalId = null }) => {
  const resolvedTerminalId = await resolveTerminalIdForInstitute(instituteId, terminalId);
  const cacheKey = `${instituteId}:${resolvedTerminalId ?? "none"}`;
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.seconds;
  }

  const setting = await BusinessSetting.findOne({
    where: { status: true, name: SERVER_TIMEOUT_SETTING_NAME },
    attributes: ["id", "value"]
  });

  if (!setting) {
    cache.set(cacheKey, {
      seconds: DEFAULT_SERVER_TIMEOUT_SECONDS,
      expiresAt: Date.now() + CACHE_TTL_MS
    });
    return DEFAULT_SERVER_TIMEOUT_SECONDS;
  }

  let overrideValue = null;
  if (resolvedTerminalId) {
    const mapping = await BusinessInstitute.findOne({
      where: {
        business_id: setting.id,
        institute_id: instituteId,
        terminal_id: resolvedTerminalId
      },
      attributes: ["value"]
    });
    overrideValue = mapping?.value;
  }

  const seconds = toPositiveSeconds(
    resolveOverrideValue(overrideValue, setting.value),
    DEFAULT_SERVER_TIMEOUT_SECONDS
  );
  cache.set(cacheKey, { seconds, expiresAt: Date.now() + CACHE_TTL_MS });
  return seconds;
};

/**
 * Race runtime work against institute/terminal server_timeout.
 * Soft timeout only — does NOT cancel in-flight LMS/external work.
 */
export const runWithServerTimeout = async ({ instituteId, terminalId = null }, work) => {
  const seconds = await loadServerTimeoutSeconds({ instituteId, terminalId });
  const timeoutMs = seconds * 1000;
  let timedOut = false;
  let timer;

  const workPromise = Promise.resolve().then(() => work());
  workPromise.catch(() => {
    // Avoid unhandled rejection if work finishes after timeout.
  });

  try {
    return await Promise.race([
      workPromise.then((result) => {
        if (timedOut) {
          return new Promise(() => {}); // never resolve after timeout
        }
        return result;
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          timedOut = true;
          reject(
            new AppError({
              statusCode: 504,
              code: ERROR_CODES.SERVER_TIMEOUT,
              message: "Server timeout"
            })
          );
        }, timeoutMs);
      })
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
};
