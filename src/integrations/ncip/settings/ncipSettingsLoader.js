import { QueryTypes } from "sequelize";
import { sequelize } from "../../../config/database.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { resolveTerminalIdForRequest } from "../../lms/settings/lmsCommunicationSettingsLoader.js";

export const NCIP_SETTING_KEYS = {
  lookupUser: [
    "fromSystemId",
    "fromSystemScheme",
    "fromAgencyId",
    "fromAgencyScheme",
    "toSystemId",
    "toSystemScheme",
    "toAgencyId",
    "toAgencyScheme",
    "userAgencyScheme",
    "loanedItemsDesired",
    "userFiscalAccountDesired",
    "userElementTypes"
  ],
  lookupItem: [
    "fromSystemId",
    "fromSystemScheme",
    "fromAgencyId",
    "fromAgencyScheme",
    "toSystemId",
    "toSystemScheme",
    "toAgencyId",
    "toAgencyScheme",
    "itemAgencyId",
    "itemAgencyScheme",
    "itemUseRestrictionTypeDesired",
    "circulationStatusDesired",
    "bibliographicDescriptionDesired",
    "requestId"
  ],
  checkin: [
    "fromSystemId",
    "fromSystemScheme",
    "fromAgencyId",
    "fromAgencyScheme",
    "toSystemId",
    "toSystemScheme",
    "toAgencyId",
    "toAgencyScheme",
    "itemAgencyId",
    "itemAgencyScheme",
    "returnDate",
    "checkInNote",
    "itemElementTypes"
  ],
  checkout: [
    "fromSystemId",
    "fromSystemScheme",
    "fromAgencyId",
    "fromAgencyScheme",
    "toSystemId",
    "toSystemScheme",
    "toAgencyId",
    "toAgencyScheme",
    "userAgencyScheme",
    "itemAgencyId",
    "itemAgencyScheme",
    "desiredDueDate",
    "feeAcknowledged",
    "overrideBlock",
    "allowLoan"
  ],
  renew: [
    "fromSystemId",
    "fromSystemScheme",
    "fromAgencyId",
    "fromAgencyScheme",
    "toSystemId",
    "toSystemScheme",
    "toAgencyId",
    "toAgencyScheme",
    "userAgencyScheme",
    "itemAgencyId",
    "itemAgencyScheme",
    "desiredDueDate",
    "feeAcknowledged",
    "overrideBlock"
  ]
};

export const ALL_NCIP_MESSAGE_SETTING_NAMES = [
  ...new Set(Object.values(NCIP_SETTING_KEYS).flat())
];

const BOOLEAN_SETTING_KEYS = new Set([
  "loanedItemsDesired",
  "userFiscalAccountDesired",
  "itemUseRestrictionTypeDesired",
  "circulationStatusDesired",
  "bibliographicDescriptionDesired",
  "feeAcknowledged",
  "overrideBlock",
  "allowLoan"
]);

const LIST_SETTING_KEYS = new Set(["userElementTypes", "itemElementTypes"]);

const REQUEST_OVERRIDE_KEYS = new Set([
  ...ALL_NCIP_MESSAGE_SETTING_NAMES,
  "institutionId"
]);

const normalizeKey = (name) => String(name ?? "").replace(/\s*\(.*\)\s*$/u, "").trim();

const getDefaultSettingValue = (key) => {
  if (BOOLEAN_SETTING_KEYS.has(key)) {
    return false;
  }
  if (LIST_SETTING_KEYS.has(key)) {
    return [];
  }
  return "";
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

const toList = (value, itemMapper) => {
  if (value === null || value === undefined || value === "") {
    return [];
  }
  return String(value)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean)
    .map(itemMapper);
};

const postProcessSettings = (raw) => ({
  ...raw,
  loanedItemsDesired: toBoolean(raw.loanedItemsDesired),
  userFiscalAccountDesired: toBoolean(raw.userFiscalAccountDesired),
  itemUseRestrictionTypeDesired: toBoolean(raw.itemUseRestrictionTypeDesired),
  circulationStatusDesired: toBoolean(raw.circulationStatusDesired),
  bibliographicDescriptionDesired: toBoolean(raw.bibliographicDescriptionDesired),
  feeAcknowledged: toBoolean(raw.feeAcknowledged),
  overrideBlock: toBoolean(raw.overrideBlock),
  allowLoan: toBoolean(raw.allowLoan),
  userElementTypes: toList(raw.userElementTypes, (value) => ({ scheme: "", value })),
  itemElementTypes: toList(raw.itemElementTypes, (value) => value)
});

const mergeRequestIntoSettings = (settings, operation, payload, instituteId, terminalId) => {
  const merged = {
    ...settings,
    institutionId: payload.institutionId ?? payload.instituteId ?? payload.insid ?? String(instituteId),
    terminalAutoId: terminalId
  };

  if (operation === "lookupUser") {
    merged.userId = String(payload.uid ?? payload.userId ?? "");
  }
  if (operation === "lookupItem") {
    merged.itemId = String(payload.itemid ?? payload.itemId ?? "");
    merged.bibliographicDescriptionDesired = true;
  }
  if (operation === "checkin") {
    merged.itemId = String(
      Array.isArray(payload.itemid) ? payload.itemid[0] : payload.itemid ?? payload.itemId ?? ""
    );
  }
  if (operation === "checkout" || operation === "renew") {
    merged.userId = String(payload.patronid ?? payload.userId ?? "");
    merged.itemId = String(
      Array.isArray(payload.itemid) ? payload.itemid[0] : payload.itemid ?? payload.itemId ?? ""
    );
  }

  if (payload.desiredDueDate !== undefined) {
    merged.desiredDueDate = payload.desiredDueDate;
  }
  if (payload.requestId !== undefined) {
    merged.requestId = payload.requestId;
  }

  for (const key of REQUEST_OVERRIDE_KEYS) {
    if (payload[key] === undefined) {
      continue;
    }
    if (BOOLEAN_SETTING_KEYS.has(key)) {
      merged[key] = toBoolean(payload[key]);
      continue;
    }
    if (LIST_SETTING_KEYS.has(key)) {
      merged[key] = Array.isArray(payload[key]) ? payload[key] : toList(payload[key], (value) => value);
      continue;
    }
    merged[key] = payload[key];
  }

  return merged;
};

const loadNcipSettingsRows = async (settingKeys, instituteId, terminalId) => {
  const settings = await sequelize.query(
    `SELECT id, name, value, data_type
     FROM businesssettings
     WHERE status = 1 AND name IN (:names)`,
    {
      replacements: { names: settingKeys },
      type: QueryTypes.SELECT
    }
  );

  const overrides = await sequelize.query(
    `SELECT business_id, value
     FROM businessinstitute
     WHERE institute_id = :instituteId AND terminal_id = :terminalId`,
    {
      replacements: { instituteId, terminalId },
      type: QueryTypes.SELECT
    }
  );

  return { settings, overrides };
};

export const requireTerminalAutoId = async (payload, instituteId) => {
  const terminalId = await resolveTerminalIdForRequest(payload, instituteId);
  if (!terminalId) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message:
        "No active terminal found for this institute. Create a terminal or send terminalid for NCIP operations."
    });
  }
  return terminalId;
};

export const loadNcipSettings = async ({ operation, instituteId, terminalId, payload }) => {
  const settingKeys = NCIP_SETTING_KEYS[operation];
  if (!settingKeys) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `Unsupported NCIP operation '${operation}'`
    });
  }

  const { settings, overrides } = await loadNcipSettingsRows(settingKeys, instituteId, terminalId);

  const overrideMap = new Map(
    overrides.map((row) => [Number(row.business_id), row.value])
  );

  const settingsByKey = new Map();
  for (const row of settings) {
    settingsByKey.set(normalizeKey(row.name), row);
  }

  const missingKeys = settingKeys.filter((key) => !settingsByKey.has(key));
  if (missingKeys.length) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message:
        `NCIP settings missing in businesssettings: ${missingKeys.join(", ")}. ` +
        "Run npm run db:migrate and npm run db:bootstrap:platform."
    });
  }

  const rawSettings = {};
  for (const key of settingKeys) {
    const row = settingsByKey.get(key);
    const overrideValue = overrideMap.get(Number(row.id));
    rawSettings[key] = overrideValue ?? row.value ?? getDefaultSettingValue(key);
  }

  return mergeRequestIntoSettings(
    postProcessSettings(rawSettings),
    operation,
    payload,
    instituteId,
    terminalId
  );
};
