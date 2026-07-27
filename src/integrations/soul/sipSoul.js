/**
 * SOUL SIP policy helpers (ICS MeansOfComm SIPSoul / SIPUOK / SIPNalsar / SIPAgaKhan parity).
 * Transport/message stack stays shared in integrations/sip2.
 */

/** After patron lookup, always clear overdue lists for the UI. */
export const clearSoulOverdue = (lookupResult) => {
  if (!lookupResult?.status) {
    return lookupResult;
  }
  return {
    ...lookupResult,
    overdueitemscount: "0",
    overdueitems: []
  };
};

export const isSoulSessionAlive = ({ sessionReady, connected } = {}) =>
  Boolean(sessionReady && connected);
