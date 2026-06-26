import { ILmsHandler } from "./base/ILmsHandler.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

export class SipStubHandler extends ILmsHandler {
  constructor(config) {
    super();
    this.config = config;
  }

  async initialize() {
    return true;
  }

  async login() {
    return true;
  }

  async lookupUser(payload) {
    return {
      status: false,
      message: "SIP handler implementation pending in Phase 9",
      data: { uid: payload.uid, itemid: payload.itemid }
    };
  }

  async lookupItem(payload) {
    return {
      status: false,
      message: "SIP handler implementation pending in Phase 9",
      data: { itemid: payload.itemid }
    };
  }

  async checkout(payload) {
    return {
      status: false,
      message: "SIP handler implementation pending in Phase 9",
      patronid: payload.patronid,
      results: []
    };
  }

  async checkin(payload) {
    return {
      status: false,
      message: "SIP handler implementation pending in Phase 9",
      results: payload.itemid?.map((id) => ({ itemid: id, status: "FAIL", remarks: "Not implemented" })) || []
    };
  }

  async renew(payload) {
    return {
      status: false,
      message: "SIP handler implementation pending in Phase 9",
      patronid: payload.patronid,
      results: []
    };
  }

  async close() {
    return true;
  }
}

export const ensureSipConfigured = (config) => {
  if (!config.host || !config.port) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "SIP LMS host/port configuration missing"
    });
  }
};
