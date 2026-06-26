import {
  TRANSACTION_REPORTS,
  getTransactionReportById
} from "../../modules/reports/constants/transactionReportRegistry.js";

describe("transaction reports registry", () => {
  it("defines four fixed reports with ids 1-4", () => {
    expect(TRANSACTION_REPORTS).toHaveLength(4);
    expect(TRANSACTION_REPORTS.map((r) => r.id)).toEqual([1, 2, 3, 4]);
    expect(TRANSACTION_REPORTS.map((r) => r.report_code)).toEqual([
      "issue",
      "return",
      "renew",
      "overdue"
    ]);
  });

  it("assigns stable filter ids per report", () => {
    const issue = getTransactionReportById(1);
    expect(issue.filters[0].id).toBe(101);
    expect(issue.filters.find((f) => f.placeholder_name === "instituteId")).toBeTruthy();
    expect(issue.filters.find((f) => f.placeholder_name === "status")).toMatchObject({
      default_value: "issue",
      dropdown_static_json: expect.arrayContaining([{ value: "issue", label: "Issue" }])
    });
    expect(issue.query_text).toMatch(/t\.status = #status#/);
    expect(issue.query_text).toMatch(/t\.type = 'issue'/);
  });

  it("returns null for unknown report id", () => {
    expect(getTransactionReportById(99)).toBeNull();
  });
});
