import { jest } from "@jest/globals";

const kohaModule = await import("../../modules/fine-payments/services/kohaFine.service.js");

jest.unstable_mockModule("../../modules/fine-payments/services/kohaFine.service.js", () => ({
  ...kohaModule,
  lookupPatronFines: jest.fn()
}));

const { lookupPatronFines, buildKohaFineUpdatePayload } = await import(
  "../../modules/fine-payments/services/kohaFine.service.js"
);
const { buildPaymentPlan } = await import("../../modules/fine-payments/services/paymentPlan.service.js");

describe("buildPaymentPlan with frontend items", () => {
  beforeEach(() => {
    lookupPatronFines.mockResolvedValue({
      user: { patronid: "CQR07", fine: "700" },
      overdue_items: [
        { itemid: "DSD489", fine: 300 },
        { itemid: "DSD499", fine: 400 }
      ]
    });
  });

  it("accepts when pay_amount matches sum of item amounts", async () => {
    const plan = await buildPaymentPlan({
      patronid: "CQR07",
      pay_amount: 500,
      items: [
        { itemid: "DSD489", amount: 300 },
        { itemid: "DSD499", amount: 200 }
      ]
    });

    expect(plan.pay_amount).toBe(500);
    expect(plan.total_amount).toBe(500);
    expect(plan.items).toEqual([
      { itemid: "DSD489", amount: 300 },
      { itemid: "DSD499", amount: 200 }
    ]);
  });

  it("rejects when pay_amount does not match items total", async () => {
    await expect(
      buildPaymentPlan({
        patronid: "CQR07",
        pay_amount: 2,
        items: [
          { itemid: "DSD489", amount: 1 },
          { itemid: "DSD499", amount: 2 }
        ]
      })
    ).rejects.toThrow("pay_amount must match the sum of item amounts");
  });

  it("rejects amount greater than Koha item fine", async () => {
    await expect(
      buildPaymentPlan({
        patronid: "CQR07",
        pay_amount: 301,
        items: [{ itemid: "DSD489", amount: 301 }]
      })
    ).rejects.toThrow("exceeds pending fine");
  });

  it("rejects invalid itemid not in Koha overdue list", async () => {
    await expect(
      buildPaymentPlan({
        patronid: "CQR07",
        pay_amount: 1,
        items: [{ itemid: "INVALID99", amount: 1 }]
      })
    ).rejects.toMatchObject({
      message: "Invalid itemid: INVALID99"
    });
  });

  it("rejects multiple invalid itemids", async () => {
    await expect(
      buildPaymentPlan({
        patronid: "CQR07",
        pay_amount: 2,
        items: [
          { itemid: "BAD1", amount: 1 },
          { itemid: "BAD2", amount: 1 }
        ]
      })
    ).rejects.toMatchObject({
      message: "Invalid itemids: BAD1, BAD2"
    });
  });
});

describe("buildKohaFineUpdatePayload", () => {
  it("sends one Koha row per itemid with amount", () => {
    const payload = buildKohaFineUpdatePayload(
      [
        { itemid: "DSD489", amount: 300 },
        { itemid: "DSD499", amount: 200 }
      ],
      "CQR07"
    );

    expect(payload).toEqual([
      { patronid: "CQR07", itemid: "DSD489", amount: 300, manager_id: "CQR07" },
      { patronid: "CQR07", itemid: "DSD499", amount: 200, manager_id: "CQR07" }
    ]);
  });
});
