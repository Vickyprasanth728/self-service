/**
 * Generates complete Self Service API documentation (all modules).
 *
 * Output:
 *   docs/selfservice-api-documentation.xlsx  (sheet 1: Request Response — primary QA reference)
 *   docs/selfservice-api-request-response.xlsx  (copy of workbook)
 *   docs/selfservice-api-documentation.html
 *   docs/selfservice-api-documentation.csv
 *
 * Run: npm run docs:api
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import * as XLSX from "xlsx";
import {
  API_CATALOG,
  CRUD_TABLES,
  DOC_META,
  HEADERS,
  REPORT_FILTER_ROWS,
  SIMPLE_HEADERS
} from "./api-documentation-data.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const docsDir = path.resolve(__dirname, "../../docs");

const COL_WIDTHS = [
  { wch: 6 },
  { wch: 24 },
  { wch: 8 },
  { wch: 38 },
  { wch: 52 },
  { wch: 16 },
  { wch: 28 },
  { wch: 55 },
  { wch: 48 },
  { wch: 34 },
  { wch: 30 },
  { wch: 10 },
  { wch: 58 },
  { wch: 14 },
  { wch: 42 }
];

const rowToArray = (api, index) => [
  index + 1,
  api.module,
  api.method,
  api.name,
  api.url,
  api.auth,
  api.permission,
  api.body,
  api.bodyTypes,
  api.query,
  api.path,
  api.successHttp,
  api.response,
  api.errorCodes,
  api.errorResponse
];

const buildRequestPayload = (api) => {
  const parts = [];
  if (api.body && api.body !== "—") {
    parts.push(`[Body]\n${api.body}`);
  }
  if (api.path && api.path !== "—") {
    parts.push(`[Path]\n${api.path}`);
  }
  if (api.bodyTypes && api.bodyTypes !== "—") {
    parts.push(`[Field types]\n${api.bodyTypes}`);
  }
  if (!parts.length) {
    return "—";
  }
  return parts.join("\n\n");
};

const simpleRowToArray = (api, index) => [
  index + 1,
  api.module,
  api.method,
  api.url,
  api.auth,
  buildRequestPayload(api),
  api.query && api.query !== "—" ? api.query : "—",
  `[HTTP ${api.successHttp}]\n${api.response}`,
  api.errorResponse && api.errorResponse !== "—"
    ? `[Codes: ${api.errorCodes}]\n${api.errorResponse}`
    : "—"
];

const SIMPLE_COL_WIDTHS = [
  { wch: 6 },
  { wch: 22 },
  { wch: 8 },
  { wch: 42 },
  { wch: 14 },
  { wch: 55 },
  { wch: 38 },
  { wch: 58 },
  { wch: 48 }
];

const escapeHtml = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/** Module order for sheets and Word sections */
const MODULE_ORDER = [
  "Health",
  "Authentication",
  "CRUD — Users",
  "CRUD — Institute",
  "CRUD — Roles",
  "CRUD — Feature Permissions",
  "CRUD — Business Permissions",
  "CRUD — Sidebar",
  "CRUD — Business Settings",
  "CRUD — Business Institute",
  "CRUD — Institute Sidebar Settings",
  "CRUD — Error Detail",
  "CRUD — Institute Error Map",
  "CRUD — Screen Config",
  "CRUD — Flow Config",
  "CRUD — Terminal",
  "CRUD — Transaction",
  "Dropdown",
  "Config / Business",
  "Feature Permissions",
  "JSON Settings",
  "Runtime (LMS)",
  "Fine Payments",
  "Dashboard",
  "Reports"
];

const groupByModule = (catalog) => {
  const map = new Map();
  catalog.forEach((api) => {
    if (!map.has(api.module)) {
      map.set(api.module, []);
    }
    map.get(api.module).push(api);
  });
  return map;
};

const buildReadmeSheet = (total) => [
  [DOC_META.title],
  [`Generated: ${new Date().toISOString()}`],
  [`Base URL: ${DOC_META.baseUrl}`],
  ["Auth header: Authorization: Bearer <accessToken>"],
  ["Content-Type: application/json (POST/PUT); multipart for users image"],
  [""],
  ["Sheets in this workbook:"],
  ["• Request Response — S.No, Method, API URL, Request, Response, Errors (primary)"],
  ["• All APIs (Full) — complete list with all columns"],
  ...MODULE_ORDER.map((m) => [`• ${m}`]),
  ["• Report Filters", "• CRUD Tables (summary)", "• Read Me"],
  [""],
  [`Total API rows: ${total}`],
  ["Regenerate: npm run docs:api"]
];

const buildHtml = (catalog, byModule) => {
  let globalSno = 0;
  const sections = MODULE_ORDER.map((moduleName) => {
    const apis = byModule.get(moduleName) || [];
    if (!apis.length) {
      return "";
    }
    const rows = apis
      .map((api) => {
        globalSno += 1;
        return `<tr>
  <td>${globalSno}</td>
  <td>${escapeHtml(api.module)}</td>
  <td>${escapeHtml(api.method)}</td>
  <td>${escapeHtml(api.name)}</td>
  <td><code>${escapeHtml(api.url)}</code></td>
  <td>${escapeHtml(api.auth)}</td>
  <td>${escapeHtml(api.permission)}</td>
  <td><pre>${escapeHtml(api.body)}</pre></td>
  <td><pre>${escapeHtml(api.bodyTypes)}</pre></td>
  <td><pre>${escapeHtml(api.query)}</pre></td>
  <td><pre>${escapeHtml(api.path)}</pre></td>
  <td>${escapeHtml(api.successHttp)}</td>
  <td><pre>${escapeHtml(api.response)}</pre></td>
  <td>${escapeHtml(api.errorCodes)}</td>
  <td><pre>${escapeHtml(api.errorResponse)}</pre></td>
</tr>`;
      })
      .join("");
    return `<h2>${escapeHtml(moduleName)}</h2>
<table class="api-table"><thead><tr>
${HEADERS.map((h) => `<th>${escapeHtml(h)}</th>`).join("")}
</tr></thead><tbody>${rows}</tbody></table>`;
  })
  .join("");

  const filterRows = REPORT_FILTER_ROWS.slice(1)
    .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`)
    .join("");

  const crudRows = CRUD_TABLES.slice(1)
    .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join("")}</tr>`)
    .join("");

  return `<!DOCTYPE html>
<html lang="en"><head>
<meta charset="UTF-8"/>
<title>${escapeHtml(DOC_META.title)}</title>
<style>
  body { font-family: Calibri, Arial, sans-serif; font-size: 10pt; margin: 24px; color: #111; }
  h1 { font-size: 20pt; color: #1e3a5f; border-bottom: 2px solid #1e3a5f; padding-bottom: 8px; }
  h2 { font-size: 14pt; color: #1e3a5f; margin-top: 28px; page-break-before: auto; }
  .meta { background: #f0f4f8; padding: 12px; margin-bottom: 20px; border-left: 4px solid #1e3a5f; }
  table { border-collapse: collapse; width: 100%; margin-bottom: 24px; font-size: 8.5pt; table-layout: fixed; }
  th, td { border: 1px solid #666; padding: 5px 6px; vertical-align: top; word-wrap: break-word; }
  th { background: #1e3a5f; color: #fff; font-weight: bold; font-size: 9pt; }
  tr:nth-child(even) { background: #f9fafb; }
  pre { margin: 0; white-space: pre-wrap; font-family: Consolas, monospace; font-size: 7.5pt; }
  code { font-family: Consolas, monospace; font-size: 8pt; }
  .toc { columns: 2; }
  .toc li { margin: 3px 0; }
</style>
</head><body>
<h1>${escapeHtml(DOC_META.title)}</h1>
<div class="meta">
<p><strong>Base URL:</strong> ${escapeHtml(DOC_META.baseUrl)}</p>
<p><strong>Authentication:</strong> <code>Authorization: Bearer &lt;accessToken&gt;</code></p>
<p><strong>CRUD UPDATE:</strong> Supports <em>change-tracker</em> body with <code>updates</code>, <code>inserts</code>, <code>deletes</code> (see Users, Roles, Feature Permissions) or plain field object.</p>
<p><strong>Total endpoints:</strong> ${catalog.length}</p>
</div>
<h3>Table of contents</h3>
<ul class="toc">
${MODULE_ORDER.map((m) => `<li>${escapeHtml(m)}</li>`).join("\n")}
</ul>
${sections}
<h2>Report filters reference</h2>
<table><thead><tr>${REPORT_FILTER_ROWS[0].map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
<tbody>${filterRows}</tbody></table>
<h2>CRUD tables summary</h2>
<table><thead><tr>${CRUD_TABLES[0].map((h) => `<th>${escapeHtml(h)}</th>`).join("")}</tr></thead>
<tbody>${crudRows}</tbody></table>
</body></html>`;
};

const main = () => {
  if (!fs.existsSync(docsDir)) {
    fs.mkdirSync(docsDir, { recursive: true });
  }

  const catalog = API_CATALOG;
  const byModule = groupByModule(catalog);
  const wb = XLSX.utils.book_new();

  const simpleRows = [SIMPLE_HEADERS, ...catalog.map((api, i) => simpleRowToArray(api, i))];
  const wsSimple = XLSX.utils.aoa_to_sheet(simpleRows);
  wsSimple["!cols"] = SIMPLE_COL_WIDTHS;
  XLSX.utils.book_append_sheet(wb, wsSimple, "Request Response");

  const allRows = [HEADERS, ...catalog.map((api, i) => rowToArray(api, i))];
  const wsAll = XLSX.utils.aoa_to_sheet(allRows);
  wsAll["!cols"] = COL_WIDTHS;
  XLSX.utils.book_append_sheet(wb, wsAll, "All APIs (Full)");

  for (const moduleName of MODULE_ORDER) {
    const apis = byModule.get(moduleName) || [];
    if (!apis.length) {
      continue;
    }
    const sheetName = moduleName.slice(0, 31).replace(/[\\/*?:\[\]]/g, "");
    const sheetRows = [HEADERS, ...apis.map((api, i) => rowToArray(api, i))];
    const ws = XLSX.utils.aoa_to_sheet(sheetRows);
    ws["!cols"] = COL_WIDTHS;
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
  }

  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(REPORT_FILTER_ROWS), "Report Filters");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(CRUD_TABLES), "CRUD Tables");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(buildReadmeSheet(catalog.length)), "Read Me");

  const xlsxPath = path.join(docsDir, "selfservice-api-documentation.xlsx");
  const requestResponsePath = path.join(docsDir, "selfservice-api-request-response.xlsx");

  const writeWorkbook = (targetPath) => {
    try {
      XLSX.writeFile(wb, targetPath);
      return targetPath;
    } catch (err) {
      if (err?.code === "EBUSY") {
        const altPath = targetPath.replace(/\.xlsx$/, "-generated.xlsx");
        XLSX.writeFile(wb, altPath);
        console.warn("Warning: file locked (close Excel). Wrote:", altPath);
        return altPath;
      }
      throw err;
    }
  };

  const writtenMain = writeWorkbook(xlsxPath);
  writeWorkbook(requestResponsePath);

  const csv = allRows
    .map((row) => row.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  fs.writeFileSync(path.join(docsDir, "selfservice-api-documentation.csv"), "\uFEFF" + csv, "utf8");

  const simpleCsv = simpleRows
    .map((row) => row.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  fs.writeFileSync(path.join(docsDir, "selfservice-api-request-response.csv"), "\uFEFF" + simpleCsv, "utf8");

  const htmlPath = path.join(docsDir, "selfservice-api-documentation.html");
  fs.writeFileSync(htmlPath, buildHtml(catalog, byModule), "utf8");

  console.log("Self Service API documentation generated:");
  console.log("  Excel (primary):", writtenMain);
  console.log("  Excel (copy):   ", requestResponsePath);
  console.log("  CSV (simple):   ", path.join(docsDir, "selfservice-api-request-response.csv"));
  console.log("  CSV (full):     ", path.join(docsDir, "selfservice-api-documentation.csv"));
  console.log("  HTML:           ", htmlPath);
  console.log("\nOpen sheet 'Request Response' for S.No | Method | API URL | Request | Response | Errors");
  console.log(`Total API rows: ${catalog.length}`);
};

main();
