import { Op } from "sequelize";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import {
  BusinessInstitute,
  BusinessSetting,
  Institute,
  Terminal
} from "../../../models/index.js";

const KIOSK_DEFAULT_SETTING_NAMES = [
  "kiosk_password",
  "university",
  "branch",
  "system",
  "card_reader_type",
  "Institutename"
];

const parseRequiredPositiveInt = (rawValue, fieldName) => {
  const hasValue =
    rawValue !== undefined && rawValue !== null && String(rawValue).trim() !== "";

  if (!hasValue) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `${fieldName} is required`
    });
  }

  const parsed = Number(rawValue);
  if (Number.isNaN(parsed) || !Number.isInteger(parsed) || parsed < 1) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `Invalid ${fieldName}`
    });
  }

  return parsed;
};

const loadInstituteAndTerminal = async (instituteId, terminalId) => {
  const institute = await Institute.findByPk(instituteId, { attributes: ["id", "name", "status"] });
  if (!institute || !institute.status) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid institute_id"
    });
  }

  const terminal = await Terminal.findByPk(terminalId, {
    attributes: ["id", "name", "institute_id", "status"]
  });
  if (!terminal || Number(terminal.institute_id) !== Number(instituteId) || !terminal.status) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid terminal_id"
    });
  }

  return { institute, terminal };
};

const castSettingValue = (value, dataType) => {
  if (value === null || value === undefined || String(value).trim() === "") {
    return null;
  }

  if (String(dataType ?? "").toLowerCase() === "number") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : value;
  }

  return String(value).trim();
};

const indexSettingsByName = (settings) => {
  const map = new Map();
  settings.forEach((row) => {
    map.set(String(row.name).toLowerCase(), row);
  });
  return map;
};

const resolveSettingValue = (settingsByName, mappingsByBusinessId, settingName) => {
  const setting = settingsByName.get(settingName.toLowerCase());
  if (!setting) {
    return null;
  }

  const mapping = mappingsByBusinessId.get(Number(setting.id));
  const rawValue = mapping?.value ?? setting.value;
  return castSettingValue(rawValue, setting.data_type);
};

const resolveTextValue = (value) => {
  if (value === null || value === undefined) {
    return null;
  }
  const trimmed = String(value).trim();
  return trimmed === "" ? null : trimmed;
};

export const getKioskPassword = async (query) => {
  const instituteId = parseRequiredPositiveInt(query.institute_id, "institute_id");
  const terminalId = parseRequiredPositiveInt(query.terminal_id, "terminal_id");

  const { institute, terminal } = await loadInstituteAndTerminal(instituteId, terminalId);

  const settings = await BusinessSetting.findAll({
    where: {
      status: true,
      name: { [Op.in]: KIOSK_DEFAULT_SETTING_NAMES }
    },
    attributes: ["id", "name", "value", "data_type"]
  });

  const settingsByName = indexSettingsByName(settings);
  const kioskSetting = settingsByName.get("kiosk_password");

  if (!kioskSetting) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "kiosk_password setting not configured"
    });
  }

  const businessIds = settings.map((row) => row.id);
  const mappings = businessIds.length
    ? await BusinessInstitute.findAll({
        where: {
          business_id: { [Op.in]: businessIds },
          institute_id: instituteId,
          terminal_id: terminalId
        },
        attributes: ["business_id", "value"]
      })
    : [];

  const mappingsByBusinessId = new Map(
    mappings.map((row) => [Number(row.business_id), row])
  );

  const kioskPassword = resolveSettingValue(
    settingsByName,
    mappingsByBusinessId,
    "kiosk_password"
  );

  if (kioskPassword === null) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "kiosk_password not found"
    });
  }

  const university =
    resolveTextValue(resolveSettingValue(settingsByName, mappingsByBusinessId, "university")) ??
    resolveTextValue(institute.name);

  const branch =
    resolveTextValue(resolveSettingValue(settingsByName, mappingsByBusinessId, "branch")) ??
    resolveTextValue(resolveSettingValue(settingsByName, mappingsByBusinessId, "Institutename")) ??
    resolveTextValue(institute.name);

  const system =
    resolveTextValue(resolveSettingValue(settingsByName, mappingsByBusinessId, "system")) ??
    resolveTextValue(terminal.name);

  const cardReaderType = resolveTextValue(
    resolveSettingValue(settingsByName, mappingsByBusinessId, "card_reader_type")
  );

  return {
    status: true,
    data: {
      kiosk_password: kioskPassword,
      university,
      branch,
      system,
      card_reader_type: cardReaderType
    }
  };
};
