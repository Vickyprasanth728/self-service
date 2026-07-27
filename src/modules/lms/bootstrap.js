import { registerHandler } from "./handlers/registry/handlerRegistry.js";
import { NcipHandler } from "./handlers/ncipHandler.js";
import { SipHandler } from "./handlers/sipHandler.js";
import { AutoLibHandler } from "../../integrations/autolib/autoLibHandler.js";
import { SoulHandler } from "../../integrations/soul/soulHandler.js";
import { EgrantalayaHandler } from "../../integrations/egrantalaya/egrantalayaHandler.js";
import { AppError } from "../../common/errors/AppError.js";
import { ERROR_CODES } from "../../common/errors/errorCodes.js";

let initialized = false;

const assertSipFamilyHostPort = (config, type) => {
  if (!config.host || !config.port) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `${type} LMS host/port configuration missing`
    });
  }
};

export const bootstrapLmsHandlers = () => {
  if (initialized) {
    return;
  }

  registerHandler("SIP", (config) => {
    assertSipFamilyHostPort(config, "SIP");
    return new SipHandler(config);
  });

  registerHandler("AUTOLIB", (config) => {
    assertSipFamilyHostPort(config, "AUTOLIB");
    return new AutoLibHandler(config);
  });

  registerHandler("SOUL", (config) => {
    assertSipFamilyHostPort(config, "SOUL");
    return new SoulHandler(config);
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

  registerHandler("EGRANTALAYA", (config) => {
    if (!config.host) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "EGRANTALAYA LMS endpoint configuration missing"
      });
    }
    return new EgrantalayaHandler(config);
  });

  initialized = true;
};
