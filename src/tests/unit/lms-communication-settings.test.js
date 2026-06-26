import {
  assertValidCommunicationType,
  INVALID_COMMUNICATION_TYPE_MESSAGE,
  parseCommunicationType
} from "../../integrations/lms/settings/communicationType.js";

describe("communication type parsing", () => {
  it("accepts SIP and NCIP only", () => {
    expect(parseCommunicationType("sip")).toBe("SIP");
    expect(parseCommunicationType("NCIP")).toBe("NCIP");
    expect(parseCommunicationType("SIP1")).toBeNull();
  });

  it("rejects SIP1 with standard message", () => {
    const check = assertValidCommunicationType("SIP1");
    expect(check.valid).toBe(false);
    expect(check.message).toBe(INVALID_COMMUNICATION_TYPE_MESSAGE("SIP1"));
  });
});
