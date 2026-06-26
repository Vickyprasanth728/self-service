import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

const parsePositiveInt = (value, fieldName, { min = 1, max } = {}) => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || (max !== undefined && parsed > max)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `${fieldName} must be an integer between ${min} and ${max ?? "∞"}`
    });
  }
  return parsed;
};

export const validateTopUsersBody = (body) => {
  const month = parsePositiveInt(body?.month, "month", { min: 1, max: 12 });
  const year = parsePositiveInt(body?.year, "year", { min: 2000, max: 2100 });
  const limit = parsePositiveInt(body?.limit, "limit", { min: 1, max: 100 });

  return { month, year, limit };
};

export const validateNewArrivalsBody = (body) => {
  const days = parsePositiveInt(body?.days, "days", { min: 1, max: 365 });
  return { days };
};
