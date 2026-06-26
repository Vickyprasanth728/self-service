import { resolveCommunicationHandler } from "../resolvers/communicationResolver.js";
import { resolveTerminalIdFromPayload } from "../../../integrations/lms/settings/lmsCommunicationSettingsLoader.js";
import { getHandlerFactory } from "../handlers/registry/handlerRegistry.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { lmsSessionPool } from "./lmsSessionPool.js";

const operationMap = {
  lookupUser: "lookupUser",
  lookupItem: "lookupItem",
  checkout: "checkout",
  checkin: "checkin",
  renew: "renew"
};

export class LmsService {
  async execute({ instituteId, operation, payload }) {
    const method = operationMap[operation];
    if (!method) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `Unsupported LMS operation '${operation}'`
      });
    }

    const terminalId = resolveTerminalIdFromPayload(payload);
    const { config } = await resolveCommunicationHandler({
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

    const timeoutMs = Number(config.timeout_ms || 3000);

    try {
      return await lmsSessionPool.run(resolvedType, config, factory, async (handler) => {
        if (typeof handler[method] !== "function") {
          throw new AppError({
            statusCode: 501,
            code: ERROR_CODES.INTERNAL_SERVER_ERROR,
            message: `Handler does not implement '${method}'`
          });
        }

        return Promise.race([
          handler[method](payload),
          new Promise((_, reject) =>
            setTimeout(
              () =>
                reject(
                  new AppError({
                    statusCode: 502,
                    code: ERROR_CODES.INTERNAL_SERVER_ERROR,
                    message: "LMS operation timeout"
                  })
                ),
              timeoutMs
            )
          )
        ]);
      });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError({
        statusCode: 502,
        code: "LMS_COMMUNICATION_ERROR",
        message: error.message || "LMS communication failed",
        errors: []
      });
    }
  }
}

export const lmsService = new LmsService();
