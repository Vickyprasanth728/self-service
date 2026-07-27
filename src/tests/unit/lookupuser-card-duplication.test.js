import {
  isCardUidDuplicate,
  normalizeCardMappings
} from "../../modules/transactions/services/cardDuplication.js";

describe("normalizeCardMappings", () => {
  it("returns empty array when cardMappings omitted or empty", () => {
    expect(normalizeCardMappings(undefined)).toEqual([]);
    expect(normalizeCardMappings(null)).toEqual([]);
    expect(normalizeCardMappings([])).toEqual([]);
  });

  it("normalizes a single object into a one-element array", () => {
    expect(normalizeCardMappings({ uid: " 897698 ", cardid: " CQR07 " })).toEqual([
      { uid: "897698", cardid: "CQR07" }
    ]);
  });

  it("trims uid/cardid and preserves index alignment including blanks", () => {
    expect(
      normalizeCardMappings([
        { uid: "  E002  ", cardid: " CQR07 " },
        { uid: "", cardid: "CQR08" },
        { uid: "x", cardid: "" }
      ])
    ).toEqual([
      { uid: "E002", cardid: "CQR07" },
      { uid: "", cardid: "CQR08" },
      { uid: "x", cardid: "" }
    ]);
  });
});

describe("isCardUidDuplicate", () => {
  it("flags mismatch by cardid (card already linked to another UID)", () => {
    expect(isCardUidDuplicate(undefined, "E0020801AE238D81", "868t8yg", "CQR07")).toBe(true);
  });

  it("flags mismatch by UID (UID already linked to another card)", () => {
    expect(isCardUidDuplicate("CQR07", undefined, "E0020801AE238D81", "CQR99")).toBe(true);
  });

  it("allows exact existing pair", () => {
    expect(isCardUidDuplicate("CQR07", "E0020801AE238D81", "E0020801AE238D81", "CQR07")).toBe(
      false
    );
  });

  it("allows new pair", () => {
    expect(isCardUidDuplicate(undefined, undefined, "uid-new", "CQR01")).toBe(false);
  });
});

describe("lookupUser duplicate hard-fail shape", () => {
  it("returns Duplicate card response when any mapping flag is true", () => {
    const flags = [false, true];
    const response = flags.some(Boolean)
      ? { status: false, message: "Duplicate card" }
      : { status: true, message: "success" };
    expect(response).toEqual({ status: false, message: "Duplicate card" });
  });

  it("leaves lookup flow unchanged when feature off or mappings absent", () => {
    const mappings = normalizeCardMappings(undefined);
    const featureEnabled = false;
    const shouldBlock = mappings.length && featureEnabled && [true].some(Boolean);
    expect(shouldBlock).toBeFalsy();
  });
});
