import { registerHandler } from "./handlers/registry/handlerRegistry.js";
import { NcipHandler } from "./handlers/ncipHandler.js";
import { SipHandler } from "./handlers/sipHandler.js";
import { AppError } from "../../common/errors/AppError.js";
import { ERROR_CODES } from "../../common/errors/errorCodes.js";

let initialized = false;

export const bootstrapLmsHandlers = () => {
  if (initialized) {
    return;
  }
  registerHandler("SIP", (config) => {
    if (!config.host || !config.port) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "SIP LMS host/port configuration missing"
      });
    }
    return new SipHandler(config);
  });
  registerHandler("NCIP", (config) => {
    if (!config.host) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "NCIP LMS endpoint configuration missing"
      });
    }
    return new NcipHandler(config);
  });
  initialized = true;
};
