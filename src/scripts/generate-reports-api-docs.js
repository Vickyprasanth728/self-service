/**
 * Generates Reports API documentation:
 *   docs/reports-api-documentation.xlsx
 *   docs/reports-api-documentation.html  (open in Microsoft Word → Save As .docx)
 *   docs/reports-api-documentation.csv
 *
 * Run: node src/scripts/generate-reports-api-docs.js
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import * as XLSX from "xlsx";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const docsDir = path.resolve(__dirname, "../../docs");

const HEADERS = [
  "S.No",
  "Method",
  "API Name",
  "Endpoint URL",
  "Auth Required",
  "Permission",
  "Request Body (JSON)",
  "Request Body (Data Types)",
  "Query Params",
  "Path Params",
  "Success HTTP",
  "Response (JSON)",
  "Error HTTP Codes",
  "Error Response (JSON)"
];

const nl = (s) => String(s).replace(/\\n/g, "\n");

const apis = [
  {
    sno: 1,
    method: "POST",
    name: "Login (prerequisite)",
    url: "/api/v1/auth/login",
    auth: "No",
    permission: "—",
    body: `{
  "username": "superadmin",
  "password": "1234"
}`,
    bodyTypes: `username: string (required, 3-150 chars)
password: string (required, min 6)`,
    query: "—",
    path: "—",
    successHttp: "200",
    response: `{
  "status": true,
  "message": "Logged in successfull...",
  "username": "superadmin",
  "userId": 1,
  "accessToken": "<JWT>",
  "refreshToken": "<JWT>",
  "institutes": []
}`,
    errorCodes: "401, 429",
    errorResponse: `{
  "status": false,
  "message": "Invalid username or password"
}`
  },
  {
    sno: 2,
    method: "GET",
    name: "List active reports (sidebar)",
    url: "/api/v1/reports",
    auth: "Yes — Bearer token",
    permission: "Reports + VIEW",
    body: "— (none)",
    bodyTypes: "—",
    query: "—",
    path: "—",
    successHttp: "200",
    response: `{
  "status": true,
  "message": "success",
  "data": {
    "items": [
      {
        "id": 1,
        "report_code": "issue",
        "report_name": "Issue Report",
        "sidebar_name": "Issue Report",
        "description": "string",
        "sort_order": 1,
        "allow_pdf": true,
        "allow_excel": true
      }
    ]
  }
}`,
    errorCodes: "401, 403",
    errorResponse: `{
  "status": false,
  "message": "Missing or invalid authorization header"
}
OR
{
  "status": false,
  "message": "Feature permission 'Reports' not found"
}`
  },
  {
    sno: 3,
    method: "GET",
    name: "Get report details + filter definitions",
    url: "/api/v1/reports/:id",
    auth: "Yes — Bearer token",
    permission: "Reports + VIEW",
    body: "— (none)",
    bodyTypes: "—",
    query: "—",
    path: `id: number (required) — report primary key
Example: /api/v1/reports/1`,
    successHttp: "200",
    response: `{
  "status": true,
  "message": "success",
  "data": {
    "report": {
      "id": 1,
      "report_code": "issue",
      "report_name": "Issue Report",
      "sidebar_name": "Issue Report",
      "description": "string | null",
      "is_active": true,
      "allow_pdf": true,
      "allow_excel": true,
      "sort_order": 1
    },
    "filters": [
      {
        "id": 101,
        "label_name": "Institute",
        "placeholder_name": "instituteId",
        "filter_type": "dropdown",
        "is_required": true,
        "default_value": null,
        "display_order": 1,
        "dropdown_query": "SELECT id AS value, name AS label FROM institute ...",
        "dropdown_static_json": null
      }
    ],
    "placeholders": ["instituteId", "fromDate", "toDate", "..."]
  }
}`,
    errorCodes: "401, 403, 404",
    errorResponse: `{
  "status": false,
  "message": "Report not found"
}`
  },
  {
    sno: 4,
    method: "GET",
    name: "Get dropdown filter options",
    url: "/api/v1/reports/:id/filters/:filterId/options",
    auth: "Yes — Bearer token",
    permission: "Reports + VIEW",
    body: "— (none)",
    bodyTypes: "—",
    query: `instituteId: number (required when dropdown SQL uses #instituteId#)
Example: ?instituteId=1`,
    path: `id: number — report id
filterId: number — report_filters.id (from GET /reports/:id)
Example: /api/v1/reports/1/filters/104/options?instituteId=1`,
    successHttp: "200",
    response: `{
  "status": true,
  "message": "success",
  "data": {
    "options": [
      { "value": 1, "label": "Default Institute" },
      { "value": 2, "label": "Branch" }
    ]
  }
}`,
    errorCodes: "400, 401, 403, 404",
    errorResponse: `{
  "status": false,
  "message": "Filter not found"
}
OR
{
  "status": false,
  "message": "instituteId is mandatory"
}`
  },
  {
    sno: 5,
    method: "POST",
    name: "Execute Issue Report",
    url: "/api/v1/reports/1/execute",
    auth: "Yes — Bearer token",
    permission: "Reports + VIEW",
    body: `{
  "filters": {
    "instituteId": 1,
    "fromDate": "2026-05-01",
    "toDate": "2026-05-15",
    "terminalId": "",
    "cardid": "",
    "bookid": "",
    "username": ""
  },
  "pagination": { "page": 1, "pageSize": 50 },
  "sort": { "column": "transtime", "direction": "desc" }
}`,
    bodyTypes: `filters.instituteId: number | string (required)
filters.fromDate: string YYYY-MM-DD (required)
filters.toDate: string YYYY-MM-DD (required)
filters.terminalId: number | string | "" (optional)
filters.cardid: string (optional, LIKE search)
filters.bookid: string (optional, LIKE search)
filters.username: string (optional, exact match)
pagination.page: integer >= 1 (optional, default 1)
pagination.pageSize: integer 1-500 (optional, default 50)
sort.column: string identifier (optional)
sort.direction: "asc" | "desc" (optional)

Flat body also accepted:
{ "instituteId": 1, "fromDate": "...", "toDate": "...", "pagination": {...} }

Aliases: insid, institute_id, from, to, patronid, itemid`,
    query: "—",
    path: "id=1 (issue report; confirm via GET /reports)",
    successHttp: "200",
    response: `{
  "status": true,
  "message": "success",
  "data": {
    "report": { "id": 1, "report_code": "issue", "report_name": "Issue Report" },
    "appliedFilters": {
      "instituteId": 1,
      "fromDate": "2026-05-01 00:00:00",
      "toDate": "2026-05-15 23:59:59",
      "terminalId": null,
      "cardid": null,
      "bookid": null,
      "username": null
    },
    "columns": [
      { "key": "itemid", "label": "Itemid" },
      { "key": "patronid", "label": "Patronid" },
      { "key": "transtime", "label": "Transtime" }
    ],
    "rows": [ { "id": 1, "itemid": "BK-1", "patronid": "P-1", "transtime": "2026-05-14 10:00:00" } ],
    "pagination": { "page": 1, "pageSize": 50, "totalRows": 100, "totalPages": 2 },
    "meta": { "executionTimeMs": 120 }
  }
}`,
    errorCodes: "400, 401, 403",
    errorResponse: `{
  "status": false,
  "message": "Institute is required (use filters.instituteId in POST body)"
}
OR
{
  "status": false,
  "message": "From Date is required (use filters.fromDate in POST body)"
}
OR
{
  "status": false,
  "message": "Unauthorized institute access"
}`
  },
  {
    sno: 6,
    method: "POST",
    name: "Execute Return Report",
    url: "/api/v1/reports/2/execute",
    auth: "Yes — Bearer token",
    permission: "Reports + VIEW",
    body: `{
  "filters": {
    "instituteId": 1,
    "fromDate": "2026-05-01",
    "toDate": "2026-05-15",
    "terminalId": "",
    "cardid": "",
    "bookid": "",
    "username": ""
  },
  "pagination": { "page": 1, "pageSize": 50 }
}`,
    bodyTypes: "Same as Issue Report (S.No 5). Report id typically 2.",
    query: "—",
    path: "id=2 (return)",
    successHttp: "200",
    response: "Same structure as Issue execute; rows have status=return, type=return.",
    errorCodes: "400, 401, 403",
    errorResponse: "Same as Issue execute (S.No 5)."
  },
  {
    sno: 7,
    method: "POST",
    name: "Execute Renew Report",
    url: "/api/v1/reports/3/execute",
    auth: "Yes — Bearer token",
    permission: "Reports + VIEW",
    body: `{
  "filters": {
    "instituteId": 1,
    "fromDate": "2026-05-01",
    "toDate": "2026-05-15",
    "terminalId": "",
    "cardid": "",
    "bookid": "",
    "username": ""
  },
  "pagination": { "page": 1, "pageSize": 50 }
}`,
    bodyTypes: "Same as Issue Report (S.No 5). Report id typically 3.",
    query: "—",
    path: "id=3 (renew)",
    successHttp: "200",
    response: "Same structure as Issue execute; rows include duedate, status=renew.",
    errorCodes: "400, 401, 403",
    errorResponse: "Same as Issue execute (S.No 5)."
  },
  {
    sno: 8,
    method: "POST",
    name: "Execute Overdue Report",
    url: "/api/v1/reports/4/execute",
    auth: "Yes — Bearer token",
    permission: "Reports + VIEW",
    body: `{
  "filters": {
    "instituteId": 1,
    "asOfDate": "2026-05-15",
    "terminalId": "",
    "cardid": "",
    "bookid": ""
  },
  "pagination": { "page": 1, "pageSize": 50 }
}`,
    bodyTypes: `filters.instituteId: number | string (required)
filters.asOfDate: string YYYY-MM-DD (required*)
  *If omitted, backend uses toDate, then fromDate as fallback
filters.terminalId: optional
filters.cardid: optional
filters.bookid: optional
pagination: same as Issue

Alternate flat body:
{ "instituteId": 1, "toDate": "2026-05-15", "pagination": {...} }`,
    query: "—",
    path: "id=4 (overdue)",
    successHttp: "200",
    response: `{
  "status": true,
  "message": "success",
  "data": {
    "report": { "id": 4, "report_code": "overdue", "report_name": "Overdue Report" },
    "appliedFilters": { "instituteId": 1, "asOfDate": "2026-05-15 23:59:59" },
    "columns": [
      { "key": "itemid", "label": "Itemid" },
      { "key": "overdue_days", "label": "Overdue Days" },
      { "key": "issued_at", "label": "Issued At" }
    ],
    "rows": [],
    "pagination": { "page": 1, "pageSize": 50, "totalRows": 0, "totalPages": 0 },
    "meta": { "executionTimeMs": 95 }
  }
}`,
    errorCodes: "400, 401, 403",
    errorResponse: `{
  "status": false,
  "message": "As Of Date is required (use filters.asOfDate in POST body)"
}
OR missing institute — same as Issue`
  },
  {
    sno: 9,
    method: "POST",
    name: "Export Issue Report (Excel)",
    url: "/api/v1/reports/1/export",
    auth: "Yes — Bearer token",
    permission: "Reports + VIEW",
    body: `{
  "format": "excel",
  "filters": {
    "instituteId": 1,
    "fromDate": "2026-05-01",
    "toDate": "2026-05-15"
  }
}`,
    bodyTypes: `format: string (required) — "excel" | "pdf"
filters: object (same fields as execute for that report)
Flat: { "format": "excel", "instituteId": 1, "fromDate": "...", "toDate": "..." }`,
    query: "—",
    path: "id=1",
    successHttp: "200",
    response: `Binary file (NOT JSON)
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="issue-report.xlsx"
Max rows: 10000`,
    errorCodes: "400, 401, 403",
    errorResponse: `{
  "status": false,
  "message": "format must be pdf or excel"
}
OR
{
  "status": false,
  "message": "Excel export is not enabled for this report"
}`
  },
  {
    sno: 10,
    method: "POST",
    name: "Export Issue Report (PDF)",
    url: "/api/v1/reports/1/export",
    auth: "Yes — Bearer token",
    permission: "Reports + VIEW",
    body: `{
  "format": "pdf",
  "filters": {
    "instituteId": 1,
    "fromDate": "2026-05-01",
    "toDate": "2026-05-15"
  }
}`,
    bodyTypes: "format: \"pdf\" (required); filters same as Excel export",
    query: "—",
    path: "id=1",
    successHttp: "200",
    response: `Binary PDF file
Content-Type: application/pdf
Content-Disposition: attachment; filename="issue-report.pdf"`,
    errorCodes: "400, 401, 403",
    errorResponse: `{
  "status": false,
  "message": "PDF export is not enabled for this report"
}`
  },
  {
    sno: 11,
    method: "POST",
    name: "Export Overdue Report (Excel)",
    url: "/api/v1/reports/4/export",
    auth: "Yes — Bearer token",
    permission: "Reports + VIEW",
    body: `{
  "format": "excel",
  "filters": {
    "instituteId": 1,
    "asOfDate": "2026-05-15"
  }
}`,
    bodyTypes: "format + filters.asOfDate (or toDate fallback)",
    query: "—",
    path: "id=4",
    successHttp: "200",
    response: "Binary .xlsx — same as S.No 9",
    errorCodes: "400, 401, 403",
    errorResponse: "Same as export errors (S.No 9)"
  },
  {
    sno: 12,
    method: "POST",
    name: "Create report (Admin)",
    url: "/api/v1/reports",
    auth: "Yes — Bearer token",
    permission: "Reports + CREATE",
    body: `{
  "report_code": "custom_report",
  "report_name": "Custom Report",
  "sidebar_name": "Custom",
  "description": "Optional text",
  "query_text": "SELECT id, name FROM institute WHERE id = #instituteId#",
  "is_active": true,
  "allow_pdf": true,
  "allow_excel": true,
  "sort_order": 100,
  "filters": [
    {
      "label_name": "Institute",
      "placeholder_name": "instituteId",
      "filter_type": "dropdown",
      "is_required": true,
      "display_order": 1,
      "dropdown_query": "SELECT id AS value, name AS label FROM institute WHERE status = 1"
    }
  ]
}`,
    bodyTypes: `report_code: string (required, unique, max 50)
report_name: string (required)
sidebar_name: string (required)
description: string | null (optional)
query_text: string (required, SELECT only, #placeholders#)
is_active: boolean (optional, default true)
allow_pdf: boolean (optional)
allow_excel: boolean (optional)
sort_order: integer (optional)
filters[]: array (optional)
  label_name: string
  placeholder_name: string
  filter_type: date|text|dropdown|number|checkbox|date_range
  is_required: boolean
  display_order: integer
  dropdown_query: string | null
  dropdown_static_json: array | null`,
    query: "—",
    path: "—",
    successHttp: "201",
    response: `{
  "status": true,
  "message": "Report created successfully",
  "data": {
    "id": 15,
    "report_code": "custom_report",
    "report_name": "Custom Report"
  }
}`,
    errorCodes: "400, 401, 403, 409",
    errorResponse: `{
  "status": false,
  "message": "Invalid query: only SELECT statements are allowed"
}
OR
{
  "status": false,
  "message": "Invalid query: forbidden SQL keyword detected"
}`
  },
  {
    sno: 13,
    method: "PUT",
    name: "Update report (Admin)",
    url: "/api/v1/reports/:id",
    auth: "Yes — Bearer token",
    permission: "Reports + UPDATE",
    body: `{
  "report_name": "Issue Report (Updated)",
  "sidebar_name": "Issue Report",
  "description": "Updated description",
  "query_text": "SELECT ...",
  "is_active": true,
  "allow_pdf": true,
  "allow_excel": true,
  "sort_order": 1,
  "filters": []
}`,
    bodyTypes: "All create fields optional on update; filters array replaces existing filters when provided",
    query: "—",
    path: "id: number — report to update",
    successHttp: "200",
    response: `{
  "status": true,
  "message": "Report updated successfully",
  "data": { "id": 1 }
}`,
    errorCodes: "400, 401, 403, 404",
    errorResponse: `{
  "status": false,
  "message": "Report not found"
}`
  },
  {
    sno: 14,
    method: "DELETE",
    name: "Delete report (Admin)",
    url: "/api/v1/reports/:id",
    auth: "Yes — Bearer token",
    permission: "Reports + DELETE",
    body: "— (none)",
    bodyTypes: "—",
    query: "—",
    path: "id: number — report to delete",
    successHttp: "200",
    response: `{
  "status": true,
  "message": "Report deleted successfully",
  "data": {}
}`,
    errorCodes: "401, 403, 404",
    errorResponse: `{
  "status": false,
  "message": "Report not found"
}`
  }
];

const filterRows = [
  ["Report Code", "Report Name", "S.No", "Label Name", "Placeholder Name", "Filter Type", "Required", "Display Order", "Used In Execute Body", "Data Type", "Notes"],
  ["issue", "Issue Report", 1, "Institute", "instituteId", "dropdown", "Yes", 1, "filters.instituteId", "number | string", "Aliases: insid, institute_id"],
  ["issue", "Issue Report", 2, "From Date", "fromDate", "date", "Yes", 2, "filters.fromDate", "string (YYYY-MM-DD)", "IST start of day"],
  ["issue", "Issue Report", 3, "To Date", "toDate", "date", "Yes", 3, "filters.toDate", "string (YYYY-MM-DD)", "IST end of day"],
  ["issue", "Issue Report", 4, "Terminal", "terminalId", "dropdown", "No", 4, "filters.terminalId", "number | \"\" | null", "Load options via filter options API"],
  ["issue", "Issue Report", 5, "Patron ID", "cardid", "text", "No", 5, "filters.cardid", "string", "Partial match LIKE"],
  ["issue", "Issue Report", 6, "Item ID", "bookid", "text", "No", 6, "filters.bookid", "string", "Partial match LIKE"],
  ["issue", "Issue Report", 7, "Operator Username", "username", "text", "No", 7, "filters.username", "string", "Exact match on users.username"],
  ["return", "Return Report", 1, "Institute", "instituteId", "dropdown", "Yes", 1, "filters.instituteId", "number | string", "Same as issue"],
  ["return", "Return Report", 2, "From Date", "fromDate", "date", "Yes", 2, "filters.fromDate", "string", ""],
  ["return", "Return Report", 3, "To Date", "toDate", "date", "Yes", 3, "filters.toDate", "string", ""],
  ["return", "Return Report", 4, "Terminal", "terminalId", "dropdown", "No", 4, "filters.terminalId", "number | null", ""],
  ["return", "Return Report", 5, "Patron ID", "cardid", "text", "No", 5, "filters.cardid", "string", ""],
  ["return", "Return Report", 6, "Item ID", "bookid", "text", "No", 6, "filters.bookid", "string", ""],
  ["return", "Return Report", 7, "Operator Username", "username", "text", "No", 7, "filters.username", "string", ""],
  ["renew", "Renew Report", 1, "Institute", "instituteId", "dropdown", "Yes", 1, "filters.instituteId", "number | string", "Same as issue"],
  ["renew", "Renew Report", 2, "From Date", "fromDate", "date", "Yes", 2, "filters.fromDate", "string", ""],
  ["renew", "Renew Report", 3, "To Date", "toDate", "date", "Yes", 3, "filters.toDate", "string", ""],
  ["renew", "Renew Report", 4, "Terminal", "terminalId", "dropdown", "No", 4, "filters.terminalId", "number | null", ""],
  ["renew", "Renew Report", 5, "Patron ID", "cardid", "text", "No", 5, "filters.cardid", "string", ""],
  ["renew", "Renew Report", 6, "Item ID", "bookid", "text", "No", 6, "filters.bookid", "string", ""],
  ["renew", "Renew Report", 7, "Operator Username", "username", "text", "No", 7, "filters.username", "string", ""],
  ["overdue", "Overdue Report", 1, "Institute", "instituteId", "dropdown", "Yes", 1, "filters.instituteId", "number | string", ""],
  ["overdue", "Overdue Report", 2, "As Of Date", "asOfDate", "date", "Yes", 2, "filters.asOfDate", "string (YYYY-MM-DD)", "Or send toDate at root — mapped automatically"],
  ["overdue", "Overdue Report", 3, "Terminal", "terminalId", "dropdown", "No", 3, "filters.terminalId", "number | null", ""],
  ["overdue", "Overdue Report", 4, "Patron ID", "cardid", "text", "No", 4, "filters.cardid", "string", ""],
  ["overdue", "Overdue Report", 5, "Item ID", "bookid", "text", "No", 5, "filters.bookid", "string", ""]
];

const toSheetRows = (rows) => rows.map((r) => (Array.isArray(r) ? r : HEADERS.map((h) => {
  const key = {
    "S.No": "sno",
    "Method": "method",
    "API Name": "name",
    "Endpoint URL": "url",
    "Auth Required": "auth",
    Permission: "permission",
    "Request Body (JSON)": "body",
    "Request Body (Data Types)": "bodyTypes",
    "Query Params": "query",
    "Path Params": "path",
    "Success HTTP": "successHttp",
    "Response (JSON)": "response",
    "Error HTTP Codes": "errorCodes",
    "Error Response (JSON)": "errorResponse"
  }[h];
  return r[key] ?? "";
})));

const apiRows = [HEADERS, ...toSheetRows(apis)];

if (!fs.existsSync(docsDir)) {
  fs.mkdirSync(docsDir, { recursive: true });
}

// Excel
const wb = XLSX.utils.book_new();
const wsApis = XLSX.utils.aoa_to_sheet(apiRows);
wsApis["!cols"] = [
  { wch: 6 },
  { wch: 8 },
  { wch: 32 },
  { wch: 42 },
  { wch: 18 },
  { wch: 18 },
  { wch: 55 },
  { wch: 45 },
  { wch: 28 },
  { wch: 28 },
  { wch: 10 },
  { wch: 55 },
  { wch: 14 },
  { wch: 40 }
];
XLSX.utils.book_append_sheet(wb, wsApis, "APIs");

const wsFilters = XLSX.utils.aoa_to_sheet(filterRows);
wsFilters["!cols"] = Array(11).fill({ wch: 22 });
XLSX.utils.book_append_sheet(wb, wsFilters, "Filters by Report");

const readme = [
  ["ICS Reports API Documentation"],
  ["Generated by: node src/scripts/generate-reports-api-docs.js"],
  ["Base URL: http://localhost:5014/api/v1"],
  ["Auth header: Authorization: Bearer <accessToken>"],
  ["Content-Type for POST/PUT: application/json"],
  [""],
  ["Sheets:"],
  ["1. APIs — full request/response per endpoint"],
  ["2. Filters by Report — all filter fields per report_code"]
];
XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(readme), "Read Me");

const xlsxPath = path.join(docsDir, "reports-api-documentation.xlsx");
XLSX.writeFile(wb, xlsxPath);

// CSV (APIs sheet only)
const csvPath = path.join(docsDir, "reports-api-documentation.csv");
const csv = apiRows
  .map((row) =>
    row
      .map((cell) => {
        const s = String(cell ?? "").replace(/"/g, '""');
        return `"${s}"`;
      })
      .join(",")
  )
  .join("\n");
fs.writeFileSync(csvPath, "\uFEFF" + csv, "utf8");

// HTML for Word
const escapeHtml = (s) =>
  String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const tableRows = apis
  .map(
    (r) => `
<tr>
  <td>${r.sno}</td>
  <td>${escapeHtml(r.method)}</td>
  <td>${escapeHtml(r.name)}</td>
  <td><code>${escapeHtml(r.url)}</code></td>
  <td>${escapeHtml(r.auth)}</td>
  <td>${escapeHtml(r.permission)}</td>
  <td><pre>${escapeHtml(r.body)}</pre></td>
  <td><pre>${escapeHtml(r.bodyTypes)}</pre></td>
  <td><pre>${escapeHtml(r.response)}</pre></td>
  <td>${escapeHtml(r.errorCodes)}</td>
  <td><pre>${escapeHtml(r.errorResponse)}</pre></td>
</tr>`
  )
  .join("");

const filterTableRows = filterRows
  .slice(1)
  .map(
    (row) =>
      `<tr>${row.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`
  )
  .join("");

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>ICS Reports API Documentation</title>
  <style>
    body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; margin: 24px; }
    h1 { font-size: 18pt; }
    h2 { font-size: 14pt; margin-top: 24px; }
    table { border-collapse: collapse; width: 100%; margin-bottom: 24px; }
    th, td { border: 1px solid #333; padding: 6px 8px; vertical-align: top; }
    th { background: #1e3a5f; color: #fff; font-weight: bold; }
    pre { margin: 0; white-space: pre-wrap; font-family: Consolas, monospace; font-size: 9pt; }
    code { font-family: Consolas, monospace; font-size: 9pt; }
    .meta { color: #444; margin-bottom: 16px; }
  </style>
</head>
<body>
  <h1>ICS Dynamic Reports — API Documentation</h1>
  <p class="meta"><strong>Base URL:</strong> http://localhost:5014/api/v1<br/>
  <strong>Auth:</strong> Authorization: Bearer &lt;accessToken&gt;<br/>
  <strong>Content-Type:</strong> application/json (POST/PUT)</p>

  <h2>1. API Reference</h2>
  <table>
    <thead>
      <tr>
        <th>S.No</th><th>Method</th><th>API Name</th><th>Endpoint URL</th>
        <th>Auth</th><th>Permission</th>
        <th>Request Body (JSON)</th><th>Request Body (Data Types)</th>
        <th>Response (JSON)</th><th>Error HTTP</th><th>Error Response</th>
      </tr>
    </thead>
    <tbody>${tableRows}</tbody>
  </table>

  <h2>2. Filters by Report</h2>
  <table>
    <thead>
      <tr>${filterRows[0].map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr>
    </thead>
    <tbody>${filterTableRows}</tbody>
  </table>
</body>
</html>`;

const htmlPath = path.join(docsDir, "reports-api-documentation.html");
fs.writeFileSync(htmlPath, html, "utf8");

console.log("Generated:");
console.log("  ", xlsxPath);
console.log("  ", csvPath);
console.log("  ", htmlPath);
console.log("\nWord: Open the .html file in Microsoft Word → File → Save As → .docx");
