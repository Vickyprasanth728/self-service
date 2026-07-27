import { SipHandler } from "../../modules/lms/handlers/sipHandler.js";
import { applyAutolibConfig, isAutolibSessionAlive } from "./sipAutoLib.js";

/**
 * AUTOLIB = SIP2 with checksum always forced off.
 * Lives under integrations/autolib (same pattern as sip2 / ncip packages).
 */
export class AutoLibHandler extends SipHandler {
  constructor(config) {
    super(applyAutolibConfig(config));
  }

  isSessionAlive() {
    return isAutolibSessionAlive({
      sessionReady: this.sessionReady,
      connected: this.client?.connected
    });
  }
}
