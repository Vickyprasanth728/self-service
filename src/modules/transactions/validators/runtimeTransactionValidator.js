import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

export const assertRuntimeTransactionContext = (payload) => {
  const branch = String(payload?.branch ?? "").trim();
  const system = String(payload?.system ?? "").trim();
  const university = String(payload?.university ?? "").trim();

  if (!branch) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "branch is mandatory and must be a non-empty string"
    });
  }

  if (!system) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "system is mandatory and must be a non-empty string"
    });
  }

  if (!university) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "university is mandatory and must be a non-empty string"
    });
  }

  return { branch, system, university };
};
