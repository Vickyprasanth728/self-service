import {
  hasCapturedQrPayment,
  isQrCodePaid
} from "../../modules/fine-payments/services/razorpay.service.js";

describe("isQrCodePaid", () => {
  it("detects closed paid QR", () => {
    expect(isQrCodePaid({ status: "closed", close_reason: "paid" })).toBe(true);
  });

  it("detects amount received", () => {
    expect(
      isQrCodePaid({
        status: "active",
        payment_amount: 100,
        payments_amount_received: 100,
        payments_count: 1
      })
    ).toBe(true);
  });

  it("returns false for unpaid active QR", () => {
    expect(
      isQrCodePaid({
        status: "active",
        payment_amount: 100,
        payments_amount_received: 0,
        payments_count: 0
      })
    ).toBe(false);
  });
});

describe("hasCapturedQrPayment", () => {
  it("detects captured payment in list", () => {
    expect(hasCapturedQrPayment([{ status: "captured", id: "pay_1" }])).toBe(true);
    expect(hasCapturedQrPayment([{ status: "created" }])).toBe(false);
  });
});
