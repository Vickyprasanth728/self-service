import {
  buildFineLookup,
  buildLoanedAndOverdueIds,
  parseFineAmount,
  resolveItemFine
} from "../../integrations/sip2/services/sipPatronLookupService.js";

describe("SIP patron lookup helpers", () => {
  it("keeps overdue items in the loaned list", () => {
    const { loanedIds, overdueIds } = buildLoanedAndOverdueIds(["1", "1544"], ["1561"]);
    expect(loanedIds).toEqual(["1", "1544", "1561"]);
    expect(overdueIds).toEqual(["1561"]);
  });

  it("parses dated fine lines", () => {
    expect(parseFineAmount("அறம் 2025-10-20 172.00")).toEqual({
      key: "அறம்",
      amount: "172.00"
    });
  });

  it("resolves item fines by title", () => {
    const fineLookup = buildFineLookup(["அறம் 2025-10-20 172.00", "Lost item 5.00"]);
    expect(resolveItemFine("அறம்", fineLookup)).toBe("172.00");
    expect(resolveItemFine("SCIENCE", fineLookup)).toBe("0");
  });
});
