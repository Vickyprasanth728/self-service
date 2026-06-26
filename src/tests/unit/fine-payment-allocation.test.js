import { allocatePayment } from "../../modules/fine-payments/services/allocation.service.js";

describe("allocatePayment", () => {
  const overdueItems = [
    { itemid: "DSD489", fine: 300 },
    { itemid: "DSD499", fine: 400 }
  ];

  it("allocates full items in FIFO order", () => {
    expect(allocatePayment(overdueItems, 500)).toEqual([
      { itemid: "DSD489", amount: 300 },
      { itemid: "DSD499", amount: 200 }
    ]);
  });

  it("allocates partial amount to first item only", () => {
    expect(allocatePayment(overdueItems, 150)).toEqual([{ itemid: "DSD489", amount: 150 }]);
  });
});
