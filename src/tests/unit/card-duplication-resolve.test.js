import { jest } from "@jest/globals";

const mockFindAll = jest.fn();

jest.unstable_mockModule("../../config/database.js", () => ({
  sequelize: {},
  sequelizeSecondary: { authenticate: jest.fn() },
  connectDatabase: jest.fn()
}));

jest.unstable_mockModule("../../config/env.js", () => ({
  env: {
    db1: { database: "new_ics_db", enabled: true }
  }
}));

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

const { resolveCardDuplicateFlags } = await import(
  "../../modules/transactions/services/cardDuplication.js"
);

describe("resolveCardDuplicateFlags", () => {
  beforeEach(() => {
    mockFindAll.mockReset();
  });

  it("queries new_ics_db tagging with type=card (same secondary DB as books)", async () => {
    mockFindAll.mockResolvedValue([{ uid: "E0020801AE238D81", tagnumber: "CQR07" }]);

    const flags = await resolveCardDuplicateFlags(1, [
      { uid: "868t8yg", cardid: "CQR07" },
      { uid: "E0020801AE238D81", cardid: "CQR99" },
      { uid: "E0020801AE238D81", cardid: "CQR07" },
      { uid: "uid-new", cardid: "CQR01" }
    ]);

    expect(flags).toEqual([true, true, false, false]);
    expect(mockFindAll).toHaveBeenCalledTimes(1);
    const where = mockFindAll.mock.calls[0][0].where;
    expect(where.institute_id).toBe(1);
    expect(where.type).toBe("card");
  });

  it("keeps false for empty uid/cardid slots without querying them as conflicts", async () => {
    mockFindAll.mockResolvedValue([]);
    const flags = await resolveCardDuplicateFlags(1, [
      { uid: "", cardid: "CQR07" },
      { uid: "x", cardid: "" }
    ]);
    expect(flags).toEqual([false, false]);
    expect(mockFindAll).not.toHaveBeenCalled();
  });

  it("soft-fails to all false when tagging query throws", async () => {
    mockFindAll.mockRejectedValue(new Error("db down"));
    const flags = await resolveCardDuplicateFlags(1, [{ uid: "a", cardid: "CQR07" }]);
    expect(flags).toEqual([false]);
  });
});
