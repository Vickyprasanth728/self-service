import {
  buildCentralAdminTransactionPayload,
  formatCentralAdminDateTime,
  SOFTWARE_NAME
} from "../../integrations/central-admin/utils/payloadBuilder.js";
import { shouldSyncToCentralAdmin } from "../../integrations/central-admin/settings/centralAdminSettingsLoader.js";

describe("central admin transaction payload", () => {
  it("maps checkout rows to Central Admin Issue records", () => {
    const payload = buildCentralAdminTransactionPayload({
      functionality: "Issue",
      patronId: "CQR07",
      itemIds: [1556],
      branch: "Central Library",
      system: "Self Service -4",
      university: "SRM",
      userIn: "admin1",
      datetime: new Date("2025-12-11T12:26:33"),
      result: {
        results: [
          {
            itemid: "1556",
            status: "SUCCESS",
            title: "गुनाहों का देवता",
            duedate: "2026-01-15"
          }
        ]
      }
    });

    expect(payload.data).toHaveLength(1);
    expect(payload.data[0]).toMatchObject({
      itemid: "1556",
      functionality: "Issue",
      patronid: "CQR07",
      title: "गुनाहों का देवता",
      duedate: "2026-01-15",
      status: "True",
      remarks: "",
      system: "Self Service -4",
      branch: "Central Library",
      university: "SRM",
      softwarename: SOFTWARE_NAME,
      userin: "admin1"
    });
    expect(payload.data[0].datetime).toBe("2025-12-11 12:26:33");
  });

  it("uses blank duedate and False status for failed rows", () => {
    const payload = buildCentralAdminTransactionPayload({
      functionality: "Return",
      patronId: "CQR07",
      itemIds: [1557],
      branch: "Central Library",
      system: "Self Service -4",
      university: "SRM",
      result: {
        data: [
          {
            itemid: 1557,
            status: "FAIL",
            remarks: "Checkin failed"
          }
        ]
      }
    });

    expect(payload.data[0]).toMatchObject({
      itemid: "1557",
      functionality: "Return",
      duedate: " ",
      status: "False",
      remarks: "Checkin failed",
      system: "Self Service -4",
      university: "SRM",
      softwarename: "Self Service"
    });
  });

  it("prefers Return patronid from result row then result then request", () => {
    const fromRow = buildCentralAdminTransactionPayload({
      functionality: "Return",
      patronId: "REQUEST",
      itemIds: [1],
      branch: "B",
      system: "S",
      university: "U",
      result: {
        patronid: "RESULT",
        data: [{ itemid: "1", status: "SUCCESS", patronid: "ROW" }]
      }
    });
    expect(fromRow.data[0].patronid).toBe("ROW");

    const fromResult = buildCentralAdminTransactionPayload({
      functionality: "Return",
      patronId: "REQUEST",
      itemIds: [1],
      branch: "B",
      system: "S",
      university: "U",
      result: {
        patronid: "RESULT",
        data: [{ itemid: "1", status: "SUCCESS" }]
      }
    });
    expect(fromResult.data[0].patronid).toBe("RESULT");

    const fromRequest = buildCentralAdminTransactionPayload({
      functionality: "Return",
      patronId: "REQUEST",
      itemIds: [1],
      branch: "B",
      system: "S",
      university: "U",
      result: { data: [{ itemid: "1", status: "SUCCESS" }] }
    });
    expect(fromRequest.data[0].patronid).toBe("REQUEST");
  });

  it("formats datetime as YYYY-MM-DD HH:mm:ss", () => {
    expect(formatCentralAdminDateTime(new Date("2025-12-11T07:06:05"))).toBe("2025-12-11 07:06:05");
  });
});

describe("shouldSyncToCentralAdmin", () => {
  it("syncs only when value is exactly both (case-insensitive)", () => {
    expect(shouldSyncToCentralAdmin("both")).toBe(true);
    expect(shouldSyncToCentralAdmin("BOTH")).toBe(true);
    expect(shouldSyncToCentralAdmin(" Both ")).toBe(true);
  });

  it("skips for web, yes, empty, missing, and other values", () => {
    expect(shouldSyncToCentralAdmin("web")).toBe(false);
    expect(shouldSyncToCentralAdmin("yes")).toBe(false);
    expect(shouldSyncToCentralAdmin("true")).toBe(false);
    expect(shouldSyncToCentralAdmin("1")).toBe(false);
    expect(shouldSyncToCentralAdmin("")).toBe(false);
    expect(shouldSyncToCentralAdmin(null)).toBe(false);
    expect(shouldSyncToCentralAdmin(undefined)).toBe(false);
  });
});
