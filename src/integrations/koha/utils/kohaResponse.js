import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

export const assertKohaSuccess = (response, fallbackMessage = "Koha API request failed") => {
  if (!response?.issuccess) {
    const kohaMessage = String(
      response?.message || response?.errormessage || response?.error || ""
    ).trim();

    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: kohaMessage || fallbackMessage
    });
  }

  return response.data;
};

export const toSuccessPayload = (data) => ({
  status: true,
  data
});
