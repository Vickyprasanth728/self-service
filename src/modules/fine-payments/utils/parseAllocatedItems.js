import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

/**
 * Sequelize/MySQL may return JSON columns as a string on read.
 */
export const parseAllocatedItems = (value) => {
  if (Array.isArray(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    try {
      const parsed = JSON.parse(value);

      if (Array.isArray(parsed)) {
        return parsed;
      }
    } catch {
      // fall through to error below
    }
  }

  throw new AppError({
    statusCode: 500,
    code: ERROR_CODES.INTERNAL_SERVER_ERROR,
    message: "Invalid allocated_items on payment record"
  });
};
