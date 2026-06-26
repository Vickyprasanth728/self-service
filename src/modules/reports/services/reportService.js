import { QueryTypes } from "sequelize";
import * as XLSX from "xlsx";
import { sequelize } from "../../../config/database.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import {
  getTransactionReportById,
  TRANSACTION_REPORTS
} from "../constants/transactionReportRegistry.js";
import {
  buildParameterizedQuery,
  extractPlaceholders,
  stripOrderBy,
  validateReportQuery
} from "../utils/queryValidator.js";
import {
  buildColumnMetadata,
  formatAppliedFilters,
  resolveReportFilterValues
} from "../utils/filterValues.js";
import { assertInstituteAccess, resolveInstituteId } from "../utils/reportAccess.js";
import { formatIstDateTime } from "../../dashboard/utils/dateRange.js";
import { buildFilterDisplayLines } from "../utils/filterDisplayResolver.js";
import { renderReportPdfBuffer } from "../utils/reportPdfRenderer.js";
import { applyReportSearch } from "../utils/reportSearch.js";

const MAX_PAGE_SIZE = 500;
const DEFAULT_PAGE_SIZE = 50;
const QUERY_TIMEOUT_MS = 10000;
const MAX_EXPORT_ROWS = 10000;
const EXPORT_EXCLUDED_COLUMNS = new Set(["id", "institute_id", "terminal_id", "status"]);

const stripExportColumns = (rows) =>
  rows.map((row) => {
    const stripped = { ...row };
    EXPORT_EXCLUDED_COLUMNS.forEach((key) => {
      delete stripped[key];
    });
    return stripped;
  });

const formatRowValues = (row) => {
  const formatted = {};
  Object.entries(row).forEach(([key, value]) => {
    if (value instanceof Date) {
      formatted[key] = formatIstDateTime(value);
      return;
    }
    formatted[key] = value;
  });
  return formatted;
};

const normalizePagination = (pagination = {}) => {
  const page = Number(pagination.page ?? 1);
  const pageSize = Number(pagination.pageSize ?? DEFAULT_PAGE_SIZE);

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "page must be a positive integer"
    });
  }

  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_PAGE_SIZE) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `pageSize must be between 1 and ${MAX_PAGE_SIZE}`
    });
  }

  return { page, pageSize, offset: (page - 1) * pageSize };
};

const applySort = (sql, sort = {}) => {
  const column = String(sort.column ?? "").trim();
  const direction = String(sort.direction ?? "desc").trim().toLowerCase();
  if (!column) {
    return sql;
  }
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(column)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid sort column"
    });
  }
  if (!["asc", "desc"].includes(direction)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "sort.direction must be asc or desc"
    });
  }
  const baseSql = stripOrderBy(sql);
  return `${baseSql} ORDER BY ${column} ${direction.toUpperCase()}`;
};

const runSelectQuery = async (sql, params, { limit, offset } = {}) => {
  let paginatedSql = sql;
  const queryParams = [...params];

  if (limit !== undefined) {
    paginatedSql += " LIMIT ?";
    queryParams.push(limit);
  }
  if (offset !== undefined) {
    paginatedSql += " OFFSET ?";
    queryParams.push(offset);
  }

  try {
    await sequelize.query(`SET SESSION MAX_EXECUTION_TIME = ${QUERY_TIMEOUT_MS}`, {
      type: QueryTypes.RAW
    });
  } catch {
    // Ignore when MySQL version does not support MAX_EXECUTION_TIME.
  }

  return sequelize.query(paginatedSql, {
    replacements: queryParams,
    type: QueryTypes.SELECT
  });
};

const runCountQuery = async (sql, params) => {
  const countSql = `SELECT COUNT(*) AS total FROM (${stripOrderBy(sql)}) AS report_data`;
  const rows = await runSelectQuery(countSql, params);
  return Number(rows[0]?.total ?? 0);
};

const mapReportSummary = (report) => ({
  id: report.id,
  report_code: report.report_code,
  report_name: report.report_name,
  sidebar_name: report.sidebar_name,
  description: report.description,
  sort_order: report.sort_order,
  allow_pdf: report.allow_pdf,
  allow_excel: report.allow_excel
});

const mapReportListItem = (report) => ({
  ...mapReportSummary(report),
  is_active: Boolean(report.is_active),
  created_at: null
});

const mapFilter = (filter) => ({
  id: filter.id,
  label_name: filter.label_name,
  placeholder_name: filter.placeholder_name,
  filter_type: filter.filter_type,
  is_required: filter.is_required,
  default_value: filter.default_value ?? null,
  display_order: filter.display_order,
  dropdown_query: filter.dropdown_query ?? null,
  dropdown_static_json: filter.dropdown_static_json ?? null
});

const getReportOrThrow = (reportId) => {
  const report = getTransactionReportById(reportId);
  if (!report) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Report not found"
    });
  }
  return report;
};

export class ReportService {
  async listSidebarReports() {
    const reports = TRANSACTION_REPORTS.filter((report) => report.is_active).sort(
      (a, b) => a.sort_order - b.sort_order || a.id - b.id
    );
    return { items: reports.map(mapReportSummary) };
  }

  async listReports() {
    const reports = [...TRANSACTION_REPORTS].sort(
      (a, b) => a.sort_order - b.sort_order || a.id - b.id
    );
    return { items: reports.map(mapReportListItem) };
  }

  async getReportDetails(reportId, { includeQuery = false } = {}) {
    const report = getReportOrThrow(reportId);
    const reportPayload = {
      ...mapReportSummary(report),
      is_active: report.is_active
    };

    if (includeQuery) {
      reportPayload.query_text = report.query_text;
    }

    return {
      report: reportPayload,
      filters: (report.filters || []).map(mapFilter),
      placeholders: extractPlaceholders(report.query_text)
    };
  }

  async runReportQuery(reportId, body, auth) {
    const report = getReportOrThrow(reportId);

    if (!report.is_active) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Report is inactive"
      });
    }

    validateReportQuery(report.query_text);

    const filters = resolveReportFilterValues(body.filters, report.filters || []);
    const instituteId = await resolveInstituteId(filters.instituteId);
    await assertInstituteAccess(auth, instituteId);
    filters.instituteId = instituteId;

    let { sql, params } = buildParameterizedQuery(report.query_text, filters);
    const sortedSql = applySort(sql, body.sort);
    ({ sql, params } = applyReportSearch(sortedSql, params, body.search));
    const pagination = body.pagination
      ? normalizePagination(body.pagination)
      : { page: 1, pageSize: MAX_EXPORT_ROWS, offset: 0 };

    const [totalRows, rows] = await Promise.all([
      runCountQuery(sql, params),
      runSelectQuery(sql, params, {
        limit: pagination.pageSize,
        offset: pagination.offset
      })
    ]);

    const formattedRows = rows.map(formatRowValues);

    return {
      report,
      filters,
      formattedRows,
      pagination: {
        page: pagination.page,
        pageSize: pagination.pageSize,
        totalRows,
        totalPages: Math.ceil(totalRows / pagination.pageSize) || 0
      }
    };
  }

  async executeReport(reportId, body, auth) {
    const startedAt = Date.now();
    const result = await this.runReportQuery(reportId, body, auth);
    const durationMs = Date.now() - startedAt;

    return {
      report: {
        id: result.report.id,
        report_code: result.report.report_code,
        report_name: result.report.report_name
      },
      appliedFilters: formatAppliedFilters(result.filters),
      search: body.search ? String(body.search).trim() : "",
      columns: buildColumnMetadata(result.formattedRows),
      rows: result.formattedRows,
      pagination: result.pagination,
      meta: {
        executionTimeMs: durationMs
      }
    };
  }

  async getFilterOptions(reportId, filterId, query, auth) {
    const report = getReportOrThrow(reportId);
    const filter = (report.filters || []).find((item) => Number(item.id) === Number(filterId));

    if (!filter) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Filter not found"
      });
    }

    if (filter.dropdown_static_json) {
      return { options: filter.dropdown_static_json };
    }

    if (!filter.dropdown_query) {
      return { options: [] };
    }

    const filters = resolveReportFilterValues(
      { instituteId: query.instituteId },
      (report.filters || []).filter((item) => item.placeholder_name === "instituteId")
    );
    const instituteId = await resolveInstituteId(filters.instituteId);
    await assertInstituteAccess(auth, instituteId);

    const { sql, params } = buildParameterizedQuery(filter.dropdown_query, {
      instituteId
    });
    const rows = await runSelectQuery(sql, params, { limit: 500 });
    return {
      options: rows.map((row) => ({
        value: row.value,
        label: row.label
      }))
    };
  }

  async exportReport(reportId, body, auth) {
    const report = getReportOrThrow(reportId);
    const format = String(body.format ?? "").trim().toLowerCase();

    if (format === "pdf" && !report.allow_pdf) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "PDF export is not enabled for this report"
      });
    }
    if (format === "excel" && !report.allow_excel) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Excel export is not enabled for this report"
      });
    }
    if (!["pdf", "excel"].includes(format)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "format must be pdf or excel"
      });
    }

    const execution = await this.runReportQuery(
      reportId,
      {
        filters: body.filters,
        search: body.search,
        pagination: body.pagination,
        sort: body.sort
      },
      auth
    );

    const rows = stripExportColumns(execution.formattedRows);
    const columns = buildColumnMetadata(rows);

    if (format === "excel") {
      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Report");
      const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
      return {
        buffer,
        contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename: `${report.report_code}-report.xlsx`
      };
    }

    const filterDisplayLines = await buildFilterDisplayLines(execution.filters);

    const buffer = await renderReportPdfBuffer({
      reportName: report.report_name,
      reportCode: report.report_code,
      columns,
      rows,
      filterDisplayLines,
      generatedAt: formatIstDateTime(new Date())
    });

    return {
      buffer,
      contentType: "application/pdf",
      filename: `${report.report_code}-report.pdf`
    };
  }
}

export const reportService = new ReportService();
