import { parseAllocatedItems } from "../../modules/fine-payments/utils/parseAllocatedItems.js";

describe("parseAllocatedItems", () => {
  it("returns arrays as-is", () => {
    const items = [{ itemid: "DSD499", amount: 9 }];
    expect(parseAllocatedItems(items)).toBe(items);
  });

  it("parses JSON string from MySQL", () => {
    const items = [{ itemid: "DSD499", amount: 9 }];
    expect(parseAllocatedItems(JSON.stringify(items))).toEqual(items);
  });

  it("throws for invalid data", () => {
    expect(() => parseAllocatedItems({})).toThrow("Invalid allocated_items on payment record");
  });
});
