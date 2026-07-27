import { SipHandler } from "../../modules/lms/handlers/sipHandler.js";
import { clearSoulOverdue, isSoulSessionAlive } from "./sipSoul.js";

/**
 * SOUL = SIP2 with overdue lists always cleared after patron lookup.
 * Checksum follows configured sipChecksumEnabled.
 * Lives under integrations/soul (same pattern as sip2 / ncip packages).
 */
export class SoulHandler extends SipHandler {
  isSessionAlive() {
    return isSoulSessionAlive({
      sessionReady: this.sessionReady,
      connected: this.client?.connected
    });
  }

  async lookupUser(payload) {
    const result = await super.lookupUser(payload);
    return clearSoulOverdue(result);
  }
}
