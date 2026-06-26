import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { loadLmsCommunicationConfig } from "../../../integrations/lms/settings/lmsCommunicationSettingsLoader.js";
import { getHandlerFactory } from "../handlers/registry/handlerRegistry.js";

export const resolveCommunicationHandler = async ({
  instituteId,
  terminalId = null,
  payload = {}
}) => {
  const config = await loadLmsCommunicationConfig({
    instituteId,
    terminalId,
    payload
  });

  const resolvedType = config.communication_type?.toUpperCase();
  const factory = getHandlerFactory(resolvedType);
  if (!factory) {
    throw new AppError({
      statusCode: 501,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: `No handler registered for communication type '${resolvedType}'`
    });
  }

  return {
    handler: factory(config),
    config
  };
};
