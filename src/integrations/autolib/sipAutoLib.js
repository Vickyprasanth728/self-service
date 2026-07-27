/**
 * AUTOLIB SIP policy helpers (ICS SIPAutoLib / recChkSum parity).
 * Transport/message stack stays shared in integrations/sip2.
 */

/** AUTOLIB always disables SIP checksum regardless of UI setting. */
export const applyAutolibConfig = (config = {}) => ({
  ...config,
  checksum_enabled: false
});

export const isAutolibSessionAlive = ({ sessionReady, connected } = {}) =>
  Boolean(sessionReady && connected);
