import { jest } from "@jest/globals";

const mockFindAll = jest.fn();

jest.unstable_mockModule("../../modules/uid/models/secondaryTagging.js", () => ({
  SecondaryTagging: {
    findAll: mockFindAll
  },
  SecondaryInstitute: null,
  SecondaryTerminal: null
}));

jest.unstable_mockModule("../../config/logger.js", () => ({
  logger: { warn: jest.fn(), error: jest.fn(), info: jest.fn() }
}));

const { resolveBookDuplicateFlags } = await import(
  "../../modules/transactions/services/bookDuplication.js"
);

describe("resolveBookDuplicateFlags", () => {
  beforeEach(() => {
    mockFindAll.mockReset();
  });

  it("returns conflict flags from tagging rows (UID and itemid mismatch)", async () => {
    mockFindAll.mockResolvedValue([{ uid: "E0020801AE238D81", tagnumber: "8" }]);

    const flags = await resolveBookDuplicateFlags(1, [
      { uid: "868t8yg", itemid: "8" },
      { uid: "E0020801AE238D81", itemid: "999" },
      { uid: "E0020801AE238D81", itemid: "8" },
      { uid: "uid-new", itemid: "2" }
    ]);

    expect(flags).toEqual([true, true, false, false]);
    expect(mockFindAll).toHaveBeenCalledTimes(1);
    const where = mockFindAll.mock.calls[0][0].where;
    expect(where.institute_id).toBe(1);
    expect(where.type).toBe("book");
  });

  it("keeps false for empty uid/itemid slots without querying them as conflicts", async () => {
    mockFindAll.mockResolvedValue([]);
    const flags = await resolveBookDuplicateFlags(1, [
      { uid: "", itemid: "8" },
      { uid: "x", itemid: "" }
    ]);
    expect(flags).toEqual([false, false]);
    expect(mockFindAll).not.toHaveBeenCalled();
  });

  it("soft-fails to all false when tagging query throws", async () => {
    mockFindAll.mockRejectedValue(new Error("db down"));
    const flags = await resolveBookDuplicateFlags(1, [{ uid: "a", itemid: "1" }]);
    expect(flags).toEqual([false]);
  });
});
