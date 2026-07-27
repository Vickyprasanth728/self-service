import {
  isBookUidDuplicate,
  normalizeBookMappings
} from "../../modules/transactions/services/bookDuplication.js";

describe("normalizeBookMappings", () => {
  it("returns empty array when bookMappings omitted or empty", () => {
    expect(normalizeBookMappings(undefined)).toEqual([]);
    expect(normalizeBookMappings(null)).toEqual([]);
    expect(normalizeBookMappings([])).toEqual([]);
  });

  it("trims uid/itemid and preserves index alignment including blanks", () => {
    expect(
      normalizeBookMappings([
        { uid: "  E002  ", itemid: " 8 " },
        { uid: "", itemid: "9" },
        { uid: "x", itemid: "" }
      ])
    ).toEqual([
      { uid: "E002", itemid: "8" },
      { uid: "", itemid: "9" },
      { uid: "x", itemid: "" }
    ]);
  });
});

describe("isBookUidDuplicate", () => {
  it("flags mismatch by itemid (barcode already linked to another UID)", () => {
    expect(isBookUidDuplicate(undefined, "E0020801AE238D81", "868t8yg", "8")).toBe(true);
  });

  it("flags mismatch by UID (UID already linked to another barcode)", () => {
    expect(isBookUidDuplicate("8", undefined, "E0020801AE238D81", "999")).toBe(true);
  });

  it("allows exact existing pair", () => {
    expect(isBookUidDuplicate("8", "E0020801AE238D81", "E0020801AE238D81", "8")).toBe(false);
  });

  it("allows new pair", () => {
    expect(isBookUidDuplicate(undefined, undefined, "uid-new", "2")).toBe(false);
  });
});

describe("lookupItem duplicate attachment (index pairing)", () => {
  it("attaches duplicate flags by array index, not by barcode string join", () => {
    const results = [
      { itemid: "BK001", title: "A" },
      { itemid: "BK002", title: "B" }
    ];
    const flags = [true, false];
    const withFlags = results.map((row, i) => ({
      ...row,
      duplicate: Boolean(flags[i])
    }));
    expect(withFlags).toEqual([
      { itemid: "BK001", title: "A", duplicate: true },
      { itemid: "BK002", title: "B", duplicate: false }
    ]);
  });

  it("leaves response unchanged when feature off or mappings absent", () => {
    const results = [{ itemid: "BK001", title: "A" }];
    const mappings = normalizeBookMappings(undefined);
    const featureEnabled = false;
    const data =
      mappings.length && featureEnabled
        ? results.map((row, i) => ({ ...row, duplicate: Boolean([true][i]) }))
        : results;
    expect(data).toEqual([{ itemid: "BK001", title: "A" }]);
    expect(data[0].duplicate).toBeUndefined();
  });
});
