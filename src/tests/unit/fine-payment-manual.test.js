import { jest } from "@jest/globals";

const kohaModule = await import("../../modules/fine-payments/services/kohaFine.service.js");
const mockLookupPatronFines = jest.fn();
const mockUpdateKohaFines = jest.fn();

jest.unstable_mockModule("../../modules/fine-payments/services/kohaFine.service.js", () => ({
  ...kohaModule,
  lookupPatronFines: mockLookupPatronFines,
  updateKohaFines: mockUpdateKohaFines
}));

const { manualFineUpdate } = await import("../../modules/fine-payments/services/finePayment.service.js");

describe("manualFineUpdate", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpdateKohaFines.mockResolvedValue([]);
  });

  it("validates payload and updates Koha fines", async () => {
    mockLookupPatronFines.mockResolvedValue({
      overdue_items: [{ itemid: "1", fine: 20 }]
    });

    const payload = [
      { patronid: "CQR07", itemid: "1", amount: 10, manager_id: "CQR07" },
      { patronid: "CQR07", itemid: "1", amount: 5, manager_id: "CQR07" }
    ];

    const result = await manualFineUpdate(payload);

    expect(mockLookupPatronFines).toHaveBeenCalledWith("CQR07");
    expect(mockUpdateKohaFines).toHaveBeenCalledWith(payload, "CQR07");
    expect(result.success).toBe(true);
    expect(result.updated_count).toBe(2);
  });

  it("rejects invalid itemid", async () => {
    mockLookupPatronFines.mockResolvedValue({
      overdue_items: [{ itemid: "10", fine: 20 }]
    });

    await expect(
      manualFineUpdate([{ patronid: "CQR07", itemid: "1", amount: 10, manager_id: "CQR07" }])
    ).rejects.toMatchObject({
      statusCode: 400,
      message: "Invalid itemid: 1"
    });
  });
});
