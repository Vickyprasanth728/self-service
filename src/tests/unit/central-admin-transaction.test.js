import {
  buildCentralAdminTransactionPayload,
  formatCentralAdminDateTime
} from "../../integrations/central-admin/services/centralAdminTransactionService.js";

describe("central admin transaction payload", () => {
  it("maps checkout rows to Central Admin Issue records", () => {
    const payload = buildCentralAdminTransactionPayload({
      functionality: "Issue",
      patronId: "CQR07",
      itemIds: [1556],
      branch: "Central Library",
      system: "Self Service -4",
      university: "SRM",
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
      university: "SRM"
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
      university: "SRM"
    });
  });

  it("formats datetime as YYYY-MM-DD HH:mm:ss", () => {
    expect(formatCentralAdminDateTime(new Date("2025-12-11T07:06:05"))).toBe("2025-12-11 07:06:05");
  });
});
