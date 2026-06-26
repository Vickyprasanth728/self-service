import { AppError } from "../errors/AppError.js";
import { ERROR_CODES } from "../errors/errorCodes.js";

const BOOLEAN_TRUE_VALUES = new Set(["true", "1", "yes", "on"]);
const BOOLEAN_FALSE_VALUES = new Set(["false", "0", "no", "off"]);

export const isBooleanLikeValue = (value) => {
  if (typeof value === "boolean") {
    return true;
  }
  if (typeof value === "number") {
    return value === 0 || value === 1;
  }
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return BOOLEAN_TRUE_VALUES.has(normalized) || BOOLEAN_FALSE_VALUES.has(normalized);
  }
  return false;
};

export const normalizeBooleanSettingValue = (value) => {
  if (typeof value === "boolean") {
    return value ? "true" : "false";
  }
  if (typeof value === "number") {
    return value === 1 ? "true" : "false";
  }
  const normalized = String(value).trim().toLowerCase();
  if (BOOLEAN_TRUE_VALUES.has(normalized)) {
    return "true";
  }
  if (BOOLEAN_FALSE_VALUES.has(normalized)) {
    return "false";
  }
  throw new AppError({
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
    message: "value must be a valid boolean (true, false, 0, or 1)"
  });
};

/** businessinstitute.value for boolean settings is stored as "0" or "1". */
export const normalizeBooleanInstituteValue = (value) => {
  if (typeof value === "boolean") {
    return value ? "1" : "0";
  }
  if (typeof value === "number") {
    return value === 1 ? "1" : "0";
  }
  const normalized = String(value).trim().toLowerCase();
  if (BOOLEAN_TRUE_VALUES.has(normalized)) {
    return "1";
  }
  if (BOOLEAN_FALSE_VALUES.has(normalized)) {
    return "0";
  }
  throw new AppError({
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
    message: "value must be a valid boolean (true, false, 0, or 1)"
  });
};

export const formatBusinessInstituteStoredValue = (value, dataType) => {
  if (value === null || value === undefined) {
    return "";
  }
  if (String(dataType ?? "").toLowerCase() === "boolean") {
    return normalizeBooleanInstituteValue(value);
  }
  if (String(dataType ?? "").toLowerCase() === "json" && typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
};
