import { validateExecuteReport, validateExportReport } from "../../modules/reports/validators/reportValidator.js";

describe("report validator", () => {
  it("keeps format out of filters on execute", () => {
    const value = validateExecuteReport({
      format: "pdf",
      filters: {
        instituteId: "1",
        fromDate: "2026-04-29",
        toDate: "2026-06-09"
      },
      search: "superadmin"
    });

    expect(value.format).toBe("pdf");
    expect(value.search).toBe("superadmin");
    expect(value.filters.format).toBeUndefined();
    expect(value.filters.instituteId).toBe("1");
  });

  it("keeps pagination and sort out of filters on export", () => {
    const value = validateExportReport({
      format: "pdf",
      filters: {
        instituteId: 1,
        fromDate: "2026-04-29",
        toDate: "2026-06-09"
      },
      pagination: { page: 1, pageSize: 20 },
      sort: { column: "transtime", direction: "desc" },
      search: "superadmin"
    });

    expect(value.format).toBe("pdf");
    expect(value.pagination).toEqual({ page: 1, pageSize: 20 });
    expect(value.sort).toEqual({ column: "transtime", direction: "desc" });
    expect(value.filters.pagination).toBeUndefined();
    expect(value.filters.sort).toBeUndefined();
  });
});
