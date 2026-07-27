import { QueryTypes } from "sequelize";
import { sequelize } from "../../../config/database.js";
import { COMMUNICATION_TYPE_KEY } from "./lmsSettingKeys.js";
import { resolveCommunicationTypeSettingId } from "./communicationTypeLookup.js";

export const ALLOWED_COMMUNICATION_TYPES = [
  "SIP",
  "NCIP",
  "AUTOLIB",
  "SOUL",
  "EGRANTALAYA"
];

export const INVALID_COMMUNICATION_TYPE_MESSAGE = (raw) =>
  `Invalid communication type '${raw}'. Allowed values: ${ALLOWED_COMMUNICATION_TYPES.join(", ")}.`;

/**
 * Accepts exact allowed types (case-insensitive). Rejects values like SIP1.
 */
export const parseCommunicationType = (value) => {
  const normalized = String(value ?? "").trim().toUpperCase();
  if (!normalized) {
    return null;
  }
  return ALLOWED_COMMUNICATION_TYPES.includes(normalized) ? normalized : null;
};

export const assertValidCommunicationType = (value, { field = "communicationType" } = {}) => {
  const raw = String(value ?? "").trim();
  if (!raw) {
    return { valid: true, value: null };
  }
  const parsed = parseCommunicationType(raw);
  if (!parsed) {
    return {
      valid: false,
      message: INVALID_COMMUNICATION_TYPE_MESSAGE(raw)
    };
  }
  return { valid: true, value: parsed };
};

export const parseOptionsList = (options) =>
  String(options ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

export const assertValueInOptions = (value, options, { field = "value" } = {}) => {
  const allowed = parseOptionsList(options);
  if (!allowed.length) {
    return { valid: true, value };
  }
  const raw = String(value ?? "").trim();
  const matches = allowed.some(
    (option) => option.localeCompare(raw, undefined, { sensitivity: "accent" }) === 0
  );
  if (!matches) {
    return {
      valid: false,
      message: `${field} must be one of: ${allowed.join(", ")}`
    };
  }
  const exact = allowed.find((option) => option.toUpperCase() === raw.toUpperCase());
  return { valid: true, value: exact ?? raw };
};

/**
 * Runtime protocol: ONLY businessinstitute.value for communicationType (per terminal).
 * Does not auto-create rows and does not fall back to businesssettings.value or SIP.
 */
export const loadCommunicationTypeForTerminal = async ({ instituteId, terminalId }) => {
  if (!instituteId) {
    return {
      error: "institute_id is required to resolve businessinstitute communicationType."
    };
  }

  if (!terminalId) {
    return {
      error:
        "No terminal could be resolved for this institute. Provide terminalid or configure an active terminal."
    };
  }

  const rows = await sequelize.query(
    `SELECT
       bi.id AS mapping_id,
       bi.value AS institute_value,
       bs.id AS setting_id,
       bs.name AS setting_name
     FROM businessinstitute bi
     INNER JOIN businesssettings bs ON bs.id = bi.business_id
     WHERE bi.institute_id = :instituteId
       AND bi.terminal_id = :terminalId
       AND LOWER(TRIM(bs.name)) = LOWER(TRIM(:settingName))
       AND (bs.status = 1 OR bs.status = TRUE)
     LIMIT 1`,
    {
      replacements: {
        instituteId,
        terminalId,
        settingName: COMMUNICATION_TYPE_KEY
      },
      type: QueryTypes.SELECT
    }
  );

  const row = rows[0];
  if (!row) {
    const settingId = await resolveCommunicationTypeSettingId();
    if (!settingId) {
      return {
        error:
          "communicationType is not defined in businesssettings. Add the setting via admin/bootstrap, then set businessinstitute per terminal."
      };
    }
    return {
      error: `communicationType is not set in businessinstitute for institute ${instituteId}, terminal ${terminalId}. Set value to ${ALLOWED_COMMUNICATION_TYPES.join(", ")}.`
    };
  }

  const effectiveRaw = String(row.institute_value ?? "").trim();
  if (!effectiveRaw) {
    return {
      error: `communicationType is empty in businessinstitute for terminal ${terminalId}. Set value to ${ALLOWED_COMMUNICATION_TYPES.join(", ")}.`
    };
  }

  const parsed = parseCommunicationType(effectiveRaw);
  if (!parsed) {
    return {
      error: INVALID_COMMUNICATION_TYPE_MESSAGE(effectiveRaw)
    };
  }

  return {
    type: parsed,
    raw: effectiveRaw,
    settingId: Number(row.setting_id),
    mappingId: Number(row.mapping_id),
    source: "businessinstitute"
  };
};
