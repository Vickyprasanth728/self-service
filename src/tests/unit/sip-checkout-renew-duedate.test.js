import {
  normalizeCheckoutBulk,
  normalizeRenewBulk
} from "../../integrations/sip2/normalizers/sipNormalizer.js";

describe("SIP checkout/renew duedate in response rows", () => {
  it("includes duedate and title on checkout SUCCESS and FAIL", () => {
    const result = normalizeCheckoutBulk("CQR39", [
      {
        ok: true,
        itemId: "12",
        title: "பொன்னியின் செல்வன்",
        dueDate: "20260823    235900"
      },
      {
        ok: false,
        itemId: "12",
        title: "பொன்னியின் செல்வன்",
        dueDate: "20260823    235900",
        screenMessage: "Issue failed : NO_MORE_RENEWALS"
      }
    ]);

    expect(result.results[0]).toEqual({
      itemid: "12",
      status: "SUCCESS",
      title: "பொன்னியின் செல்வன்",
      duedate: "2026-08-23"
    });
    expect(result.results[1]).toEqual({
      itemid: "12",
      status: "FAIL",
      title: "பொன்னியின் செல்வன்",
      duedate: "2026-08-23",
      remarks: "Issue failed : NO_MORE_RENEWALS"
    });
  });

  it("includes empty duedate on renew FAIL when LMS omits AH", () => {
    const result = normalizeRenewBulk("CQR39", [
      {
        ok: false,
        itemId: "12",
        title: "பொன்னியின் செல்வன்",
        dueDate: "",
        screenMessage: "Renew failed : NO_MORE_RENEWALS"
      }
    ]);

    expect(result.results[0]).toEqual({
      itemid: "12",
      status: "FAIL",
      title: "பொன்னியின் செல்வன்",
      duedate: "",
      remarks: "Renew failed : NO_MORE_RENEWALS"
    });
  });
});
