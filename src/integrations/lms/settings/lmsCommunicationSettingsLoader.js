import { Op } from "sequelize";
import {
  BusinessInstitute,
  BusinessSetting,
  Institute,
  Terminal
} from "../../../models/index.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import {
  COMMUNICATION_TYPE_KEY,
  LMS_TRANSPORT_SETTING_KEYS
} from "./lmsSettingKeys.js";
import { loadCommunicationTypeForTerminal } from "./communicationType.js";

const normalizeKey = (name) => String(name ?? "").replace(/\s*\(.*\)\s*$/u, "").trim();

const PROTOCOL_NAME_HOSTS = /^(SIP|NCIP|AUTOLIB|SOUL|EGRANTALAYA)$/i;

const SIP_FAMILY_TYPES = new Set(["SIP", "AUTOLIB", "SOUL"]);

/** Empty businessinstitute override falls back to businesssettings default (transport fields only). */
const resolveTransportSettingValue = (overrideValue, defaultValue) => {
  if (overrideValue === null || overrideValue === undefined) {
    return String(defaultValue ?? "").trim();
  }
  const trimmed = String(overrideValue).trim();
  if (!trimmed) {
    return String(defaultValue ?? "").trim();
  }
  return trimmed;
};

const toBoolean = (value) => {
  if (value === null || value === undefined || value === "") {
    return false;
  }
  if (typeof value === "boolean") {
    return value;
  }
  const normalized = String(value).trim().toLowerCase();
  return normalized === "1" || normalized === "true" || normalized === "yes";
};

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const resolveTerminalIdFromPayload = (payload) => {
  const raw =
    payload?.terminalAutoId ??
    payload?.terminalid ??
    payload?.terminal_id ??
    payload?.institute_terminal_id;
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return null;
  }
  const terminalId = Number(raw);
  if (!Number.isInteger(terminalId) || terminalId < 1) {
    return null;
  }
  return terminalId;
};

export const resolveTerminalIdForInstitute = async (instituteId, terminalId) => {
  if (terminalId) {
    return terminalId;
  }
  const terminal = await Terminal.findOne({
    where: { institute_id: instituteId, status: true },
    order: [["id", "ASC"]],
    attributes: ["id"]
  });
  return terminal ? Number(terminal.id) : null;
};

/** Payload terminalid is optional; falls back to first active terminal for the institute. */
export const resolveTerminalIdForRequest = async (payload, instituteId, terminalId = null) => {
  const fromPayload = terminalId ?? resolveTerminalIdFromPayload(payload);
  return resolveTerminalIdForInstitute(instituteId, fromPayload);
};

const loadTransportSettingValues = async ({ instituteId, terminalId }) => {
  const resolvedTerminalId = await resolveTerminalIdForInstitute(instituteId, terminalId);

  const [settings, overrides] = await Promise.all([
    BusinessSetting.findAll({
      where: { status: true, name: LMS_TRANSPORT_SETTING_KEYS },
      attributes: ["id", "name", "value", "data_type"]
    }),
    resolvedTerminalId
      ? BusinessInstitute.findAll({
          where: { institute_id: instituteId, terminal_id: resolvedTerminalId },
          attributes: ["business_id", "value"]
        })
      : []
  ]);

  const overrideMap = new Map(
    overrides.map((row) => [Number(row.business_id), row.value])
  );

  const values = {};
  for (const row of settings) {
    const key = normalizeKey(row.name);
    if (!LMS_TRANSPORT_SETTING_KEYS.includes(key) || key === COMMUNICATION_TYPE_KEY) {
      continue;
    }
    const overrideValue = overrideMap.get(Number(row.id));
    values[key] = resolveTransportSettingValue(overrideValue, row.value);
  }

  for (const key of LMS_TRANSPORT_SETTING_KEYS) {
    if (key !== COMMUNICATION_TYPE_KEY && values[key] === undefined) {
      values[key] = "";
    }
  }

  return { values, terminalId: resolvedTerminalId };
};

const buildSipFamilyConfig = (instituteId, communicationType, raw) => ({
  institute_id: instituteId,
  communication_type: communicationType,
  host: String(raw.sipHost ?? "").trim(),
  port: toNumber(raw.sipPort),
  username: raw.sipUsername ?? "",
  password: raw.sipPassword ?? "",
  timeout_ms: toNumber(raw.sipTimeoutMs, 3000),
  retry_limit: toNumber(raw.sipRetryLimit, 2),
  // AUTOLIB always disables checksum regardless of UI setting
  checksum_enabled:
    communicationType === "AUTOLIB" ? false : toBoolean(raw.sipChecksumEnabled)
});

const buildNcipConfig = (instituteId, raw) => ({
  institute_id: instituteId,
  communication_type: "NCIP",
  host: String(raw.ncipHost ?? "").trim(),
  port: toNumber(raw.ncipPort) || null,
  username: "",
  password: "",
  timeout_ms: toNumber(raw.ncipTimeoutMs, 10000),
  retry_limit: toNumber(raw.ncipRetryLimit, 2),
  checksum_enabled: false
});

const buildEgrantalayaConfig = (instituteId, raw) => {
  let host = String(raw.egrantalayaHost ?? "").trim();
  if (host && !/^https?:\/\//i.test(host) && !PROTOCOL_NAME_HOSTS.test(host)) {
    host = `http://${host}`;
  }
  return {
    institute_id: instituteId,
    communication_type: "EGRANTALAYA",
    host,
    username: String(raw.egrantalayaUsername ?? "").trim(),
    password: String(raw.egrantalayaPassword ?? "").trim(),
    cluster: String(raw.egrantalayaCluster ?? "").trim(),
    agency_code: String(raw.egrantalayaAgencyCode ?? "").trim(),
    timeout_ms: toNumber(raw.egrantalayaTimeoutMs, 20000),
    retry_limit: 0,
    checksum_enabled: false
  };
};

export const loadLmsCommunicationConfig = async ({
  instituteId,
  terminalId = null,
  payload = {}
}) => {
  const resolvedTerminalId = await resolveTerminalIdForRequest(payload, instituteId, terminalId);

  if (!resolvedTerminalId) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message:
        "No active terminal found for this institute. Create a terminal or send terminalid in the request."
    });
  }

  const typeResult = await loadCommunicationTypeForTerminal({
    instituteId,
    terminalId: resolvedTerminalId
  });

  if (typeResult.error) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: typeResult.error
    });
  }

  const resolvedType = typeResult.type;
  const { values } = await loadTransportSettingValues({
    instituteId,
    terminalId: resolvedTerminalId
  });

  values[COMMUNICATION_TYPE_KEY] = resolvedType;

  let config;
  if (resolvedType === "NCIP") {
    config = buildNcipConfig(instituteId, values);
  } else if (resolvedType === "EGRANTALAYA") {
    config = buildEgrantalayaConfig(instituteId, values);
  } else if (SIP_FAMILY_TYPES.has(resolvedType)) {
    config = buildSipFamilyConfig(instituteId, resolvedType, values);
  } else {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `Unsupported communication type '${resolvedType}'`
    });
  }

  config.terminal_id = resolvedTerminalId;

  if (SIP_FAMILY_TYPES.has(resolvedType) && (!config.host || !config.port)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `${resolvedType} LMS host/port configuration missing in business settings`
    });
  }

  if (resolvedType === "NCIP") {
    const ncipHost = String(config.host ?? "").trim();
    if (!ncipHost || PROTOCOL_NAME_HOSTS.test(ncipHost)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message:
          "NCIP endpoint (ncipHost) is missing or invalid for this terminal. " +
          "Set businessinstitute ncipHost to http://host:port (separate from communicationType)."
      });
    }
  }

  if (resolvedType === "EGRANTALAYA") {
    const host = String(config.host ?? "").trim();
    if (!host || PROTOCOL_NAME_HOSTS.test(host)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message:
          "EGRANTALAYA endpoint (egrantalayaHost) is missing or invalid for this terminal. " +
          "Set businessinstitute egrantalayaHost to a full .asmx URL (separate from communicationType)."
      });
    }
    if (!config.username || !config.password || !config.cluster || !config.agency_code) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message:
          "EGRANTALAYA credentials incomplete. Set egrantalayaUsername, egrantalayaPassword, " +
          "egrantalayaCluster, and egrantalayaAgencyCode for this terminal."
      });
    }
  }

  return config;
};

/**
 * Resolves institute when insid is omitted (e.g. book details).
 * Prefers institutes with active SIP host configured.
 */
export const resolveDefaultLmsInstituteId = async () => {
  const sipHostSetting = await BusinessSetting.findOne({
    where: { name: "sipHost", status: true },
    attributes: ["id"]
  });

  if (sipHostSetting) {
    const mapping = await BusinessInstitute.findOne({
      where: {
        business_id: sipHostSetting.id,
        value: { [Op.and]: [{ [Op.ne]: "" }, { [Op.ne]: null }] }
      },
      order: [["institute_id", "ASC"]],
      attributes: ["institute_id"]
    });
    if (mapping?.institute_id) {
      return Number(mapping.institute_id);
    }
  }

  const institute = await Institute.findOne({
    where: { status: true },
    order: [["id", "ASC"]],
    attributes: ["id"]
  });

  if (!institute) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "LMS communication configuration missing"
    });
  }

  return Number(institute.id);
};
