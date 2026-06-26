import { buildPatronInfoMessage, buildPatronInfoSummary } from "../../integrations/sip2/builders/sipBuilder.js";
import {
  parseCheckoutResponse,
  parseItemInfoResponse,
  parseLoginResponse,
  parsePatronInfoResponse
} from "../../integrations/sip2/parsers/sipParser.js";

describe("SIP parser", () => {
  it("parses login response", () => {
    const parsed = parseLoginResponse("941");
    expect(parsed.ok).toBe(true);
  });

  it("parses item info response", () => {
    const parsed = parseItemInfoResponse("18|ABB001|AJData Structures|AQSTACK|AFOK|");
    expect(parsed.itemId).toBe("B001");
    expect(parsed.title).toBe("Data Structures");
  });

  it("parses embedded item info fields", () => {
    const parsed = parseItemInfoResponse(
      "1804020120260513    113041AB12|AJ2|AQ2CQR|AH20260717    235900|"
    );
    expect(parsed.itemId).toBe("12");
    expect(parsed.title).toBe("2");
    expect(parsed.dueDate).toBe("20260717    235900");
    expect(parsed.validItem).toBe(true);
  });

  it("marks invalid embedded item info", () => {
    const parsed = parseItemInfoResponse("1801010120260513    175037AB10000|AJ|");
    expect(parsed.itemId).toBe("10000");
    expect(parsed.title).toBe("");
    expect(parsed.validItem).toBe(false);
  });

  it("parses checkout response", () => {
    const parsed = parseCheckoutResponse("121|AAU001|ABB001|AJBook|AH20260401    000000|AFOK|");
    expect(parsed.ok).toBe(true);
    expect(parsed.itemId).toBe("B001");
  });

  it("requests charged items in patron info", () => {
    const chargedSummary = buildPatronInfoSummary();
    expect(chargedSummary).toBe("  Y       ");
    expect(buildPatronInfoSummary({ overdueItems: true, chargedItems: false })).toBe(" Y        ");
    const message = buildPatronInfoMessage({
      institutionId: "1",
      patronId: "CQR07",
      terminalPassword: "secret",
      language: "000",
      summary: chargedSummary
    });
    expect(message.startsWith("63000")).toBe(true);
    expect(message).toContain(`${chargedSummary}AO1|AACQR07|ACsecret|`);
  });

  it("parses patron charged and overdue items", () => {
    const parsed = parsePatronInfoResponse(
      "64|BLY|AACQR07|AE Ganeshkumar Dhayalan|BEsupport@2cqr.in|BF9344002002|BV0|AU12|AU13|AT14|AF|"
    );
    expect(parsed.validPatron).toBe(true);
    expect(parsed.chargedItems).toEqual(["12", "13"]);
    expect(parsed.overdueItems).toEqual(["14"]);
  });

  it("parses patron fixed charged item counts", () => {
    const parsed = parsePatronInfoResponse(
      "64              00020260513    113040000000000002000000000000AO2CQR|AACQR07|AE Ganeshkumar Dhayalan|BLY|BV0|AF|"
    );
    expect(parsed.chargedItemsCount).toBe(2);
    expect(parsed.institutionId).toBe("2CQR");
    expect(parsed.chargedItems).toEqual([]);
  });
});
