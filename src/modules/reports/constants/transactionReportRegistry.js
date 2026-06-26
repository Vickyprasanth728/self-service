import { STANDARD_REPORTS } from "./standardReports.js";

/** Stable filter ids for dropdown options URL: reportId * 100 + display_order */
const buildFilterId = (reportId, displayOrder) => reportId * 100 + displayOrder;

/**
 * Fixed transaction reports (ICS-compatible ids 1–4).
 * 1 = Issue, 2 = Return, 3 = Renew, 4 = Overdue
 */
export const TRANSACTION_REPORTS = STANDARD_REPORTS.map((definition, index) => {
  const id = index + 1;
  const filters = (definition.filters ?? []).map((filter) => ({
    ...filter,
    id: buildFilterId(id, filter.display_order)
  }));

  return {
    id,
    report_code: definition.report_code,
    report_name: definition.report_name,
    sidebar_name: definition.sidebar_name,
    description: definition.description,
    query_text: definition.query_text,
    sort_order: definition.sort_order,
    is_active: true,
    allow_pdf: true,
    allow_excel: true,
    filters
  };
});

export const getTransactionReportById = (reportId) => {
  const id = Number(reportId);
  if (!Number.isInteger(id) || id < 1) {
    return null;
  }
  return TRANSACTION_REPORTS.find((report) => report.id === id) ?? null;
};
