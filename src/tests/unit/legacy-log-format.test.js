import {
  buildPrefixedLine,
  buildReceivedLine,
  buildSentLine,
  formatLegacyDate,
  formatLegacyPrefix,
  getLogMonthKey
} from "../../common/logging/legacyLogFormat.js";

describe("legacy log format", () => {
  const sampleDate = new Date(2026, 3, 1, 12, 10, 30);

  test("formats legacy date as DD-MM-YYYY HH:mm:ss", () => {
    expect(formatLegacyDate(sampleDate)).toBe("01-04-2026 12:10:30");
  });

  test("formats outer prefix with spaces", () => {
    expect(formatLegacyPrefix(sampleDate)).toBe("( 01-04-2026 12:10:30 )");
  });

  test("builds month key for file names", () => {
    expect(getLogMonthKey(sampleDate)).toBe("2026_04");
  });

  test("builds SENT line like ServLog sample", () => {
    const line = buildSentLine("9300CN", sampleDate);
    expect(line).toMatch(/^\( 01-04-2026 12:10:30 \) - SENT: \(01-04-2026 12:10:30\) 9300CN$/);
  });

  test("builds RCVD line like ServLog sample", () => {
    const line = buildReceivedLine("941AY", sampleDate);
    expect(line).toMatch(/^\( 01-04-2026 12:10:30 \) - RCVD: \(01-04-2026 12:10:30\) 941AY$/);
  });

  test("builds error-style prefixed line", () => {
    expect(buildPrefixedLine("SQL ExecuteQuery Error", sampleDate)).toBe(
      "( 01-04-2026 12:10:30 ) - SQL ExecuteQuery Error"
    );
  });
});
