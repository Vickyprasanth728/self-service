import {
  appendChecksum,
  calculateChecksum,
  hasResponseChecksum,
  stripChecksum,
  verifyChecksum
} from "../../integrations/sip2/utils/checksum.js";

describe("SIP checksum", () => {
  const base = "9300CNterminal|COsip2|";

  it("calculates and verifies a trailing checksum", () => {
    const withSeq = `${base}AZ000000`;
    const message = appendChecksum(withSeq);
    expect(hasResponseChecksum(message)).toBe(true);
    expect(verifyChecksum(message)).toBe(true);
    expect(stripChecksum(message)).toBe(withSeq);
  });

  it("does not treat checksum as present when response has no AY suffix", () => {
    expect(hasResponseChecksum(`${base}AZ000000`)).toBe(false);
    expect(verifyChecksum(`${base}AZ000000`)).toBe(false);
  });

  it("fails verification when checksum digits are wrong", () => {
    const withSeq = `${base}AZ000000`;
    const bad = `${withSeq}AY0000`;
    expect(hasResponseChecksum(bad)).toBe(true);
    expect(verifyChecksum(bad)).toBe(false);
  });

  it("matches checksum only at end of message", () => {
    const payload = "94AY1234|COtest|AZ000001";
    const checksum = calculateChecksum(payload);
    const message = `${payload}AY${checksum}`;
    expect(verifyChecksum(message)).toBe(true);
  });
});
