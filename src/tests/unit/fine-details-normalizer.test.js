import { normalizeFineDetailsResponse } from "../../modules/fine-payments/normalizers/fineDetailsNormalizer.js";

describe("normalizeFineDetailsResponse", () => {
  it("returns user, loaned_items, overdue_items with title, date_due, and fine", () => {
    const result = normalizeFineDetailsResponse({
      user: {
        patronid: "CQR39",
        name: " Anitha",
        fine: "86.000000"
      },
      loaned_items: [
        {
          itemid: "DSD499",
          title: "Economics and Management for Engineers",
          date_due: "2026-05-12"
        }
      ],
      overdue_items: [
        {
          itemid: "DSD493",
          title: "Economics and Management for Engineers",
          date_due: "2026-05-12",
          fine: "9.000000"
        },
        {
          itemid: "0612",
          title: "Other",
          fine: "9.000000"
        }
      ]
    });

    expect(result).toEqual({
      user: {
        patronid: "CQR39",
        fine: "86"
      },
      loaned_items: [
        {
          itemid: "DSD499",
          title: "Economics and Management for Engineers",
          date_due: "2026-05-12",
          fine: 0
        }
      ],
      overdue_items: [
        {
          itemid: "DSD493",
          title: "Economics and Management for Engineers",
          date_due: "2026-05-12",
          fine: 9
        },
        {
          itemid: "0612",
          title: "Other",
          date_due: null,
          fine: 9
        }
      ],
      total_outstanding: 18
    });
  });
});
