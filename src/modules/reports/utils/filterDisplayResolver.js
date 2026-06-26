import { Institute, Terminal } from "../../../models/index.js";
import { formatAppliedFilters } from "./filterValues.js";

const FILTER_LABELS = {
  instituteId: "Institute",
  fromDate: "From Date",
  toDate: "To Date",
  asOfDate: "As Of Date",
  terminalId: "Terminal",
  cardid: "Patron ID",
  bookid: "Item ID",
  username: "Operator",
  status: "Status"
};

const toDateOnly = (value) => {
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  const text = String(value ?? "").trim();
  const match = text.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : text;
};

const isEmpty = (value) =>
  value === null || value === undefined || String(value).trim() === "";

/**
 * Build human-readable filter lines for PDF/export (names instead of raw IDs).
 * @param {Record<string, unknown>} filters Resolved filters from runReportQuery
 * @returns {Promise<{ label: string, value: string }[]>}
 */
export const buildFilterDisplayLines = async (filters = {}) => {
  const formatted = formatAppliedFilters(filters);
  const lines = [];

  const instituteId = filters.instituteId;
  if (!isEmpty(instituteId)) {
    const institute = await Institute.findByPk(Number(instituteId), {
      attributes: ["name"],
      raw: true
    });
    lines.push({
      label: FILTER_LABELS.instituteId,
      value: institute?.name?.trim() || `ID ${instituteId}`
    });
  }

  for (const key of ["fromDate", "toDate", "asOfDate"]) {
    if (isEmpty(formatted[key])) {
      continue;
    }
    lines.push({
      label: FILTER_LABELS[key],
      value: toDateOnly(formatted[key])
    });
  }

  const terminalId = filters.terminalId;
  if (!isEmpty(terminalId)) {
    const terminal = await Terminal.findByPk(Number(terminalId), {
      attributes: ["name"],
      raw: true
    });
    lines.push({
      label: FILTER_LABELS.terminalId,
      value: terminal?.name?.trim() || `ID ${terminalId}`
    });
  }

  for (const key of ["cardid", "bookid", "username", "status"]) {
    if (isEmpty(formatted[key])) {
      continue;
    }
    lines.push({
      label: FILTER_LABELS[key],
      value: String(formatted[key]).trim()
    });
  }

  return lines;
};
