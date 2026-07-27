import { jest } from "@jest/globals";
import { AutoLibHandler } from "../../integrations/autolib/autoLibHandler.js";
import { applyAutolibConfig } from "../../integrations/autolib/sipAutoLib.js";
import { SoulHandler } from "../../integrations/soul/soulHandler.js";
import { clearSoulOverdue } from "../../integrations/soul/sipSoul.js";
import { SipHandler } from "../../modules/lms/handlers/sipHandler.js";

describe("AUTOLIB package", () => {
  test("applyAutolibConfig forces checksum off", () => {
    expect(applyAutolibConfig({ checksum_enabled: true }).checksum_enabled).toBe(false);
  });

  test("handler forces checksum_enabled false", () => {
    const handler = new AutoLibHandler({
      host: "127.0.0.1",
      port: 6001,
      checksum_enabled: true,
      username: "SIP1",
      password: "SIP1"
    });
    expect(handler.config.checksum_enabled).toBe(false);
  });
});

describe("SOUL package", () => {
  test("clearSoulOverdue clears overdue lists", () => {
    const cleared = clearSoulOverdue({
      status: true,
      overdueitemscount: "2",
      overdueitems: [{ itemid: "BK2" }],
      loaneditems: [{ itemid: "BK1" }]
    });
    expect(cleared.overdueitemscount).toBe("0");
    expect(cleared.overdueitems).toEqual([]);
    expect(cleared.loaneditems).toHaveLength(1);
  });

  test("handler clears overdue after lookupUser", async () => {
    const sipLookup = jest.spyOn(SipHandler.prototype, "lookupUser").mockResolvedValue({
      status: true,
      message: "success",
      patronid: "K00001",
      name: "Test",
      loaneditemscount: "1",
      loaneditems: [{ itemid: "BK1", title: "A", duedate: "2026-08-01", fine: "0" }],
      overdueitemscount: "2",
      overdueitems: [
        { itemid: "BK2", title: "B", duedate: "2026-01-01", fine: "10" },
        { itemid: "BK3", title: "C", duedate: "2026-01-02", fine: "5" }
      ]
    });

    const handler = new SoulHandler({
      host: "127.0.0.1",
      port: 6001,
      checksum_enabled: true,
      username: "SIP1",
      password: "SIP1"
    });

    const result = await handler.lookupUser({ uid: "K00001" });
    expect(result.overdueitemscount).toBe("0");
    expect(result.overdueitems).toEqual([]);
    expect(result.loaneditems).toHaveLength(1);

    sipLookup.mockRestore();
  });

  test("respects configured checksum_enabled", () => {
    const handler = new SoulHandler({
      host: "127.0.0.1",
      port: 6001,
      checksum_enabled: true
    });
    expect(handler.config.checksum_enabled).toBe(true);
  });
});
