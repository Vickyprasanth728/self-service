# ICS Dynamic Reports — Complete Documentation

This document explains how the **Dynamic Report Builder** works in the ICS project: backend (Node.js / Express) and how the **React** frontend should integrate with it.

**Related assets**

| Asset | Path |
|-------|------|
| OpenAPI (partial) | `src/docs/openapi.yaml` |
| Postman collection | `postman/ICS-Reports.postman_collection.json` |
| Backend module | `src/modules/reports/` |

**Base URL:** `http://<host>:<port>/api/v1` (default port `5014`)

---

## Table of contents

1. [Overview](#1-overview)
2. [Architecture](#2-architecture)
3. [Database](#3-database)
4. [Standard reports (seeded)](#4-standard-reports-seeded)
5. [Backend API reference](#5-backend-api-reference)
6. [Request & response contracts](#6-request--response-contracts)
7. [How execution works (security)](#7-how-execution-works-security)
8. [Permissions](#8-permissions)
9. [Setup & operations](#9-setup--operations)
10. [React frontend guide](#10-react-frontend-guide)
11. [Admin: create custom reports](#11-admin-create-custom-reports)
12. [Troubleshooting](#12-troubleshooting)

---

## 1. Overview

### What it does

Administrators can define reports in the database (SQL + filters) without redeploying code. End users:

1. See active reports in the sidebar.
2. Open a report → UI loads filter definitions from the API.
3. Enter filter values → click **Go** → table shows results.
4. Optionally export to **PDF** or **Excel**.

### Data source

Reports query the ICS **`transaction`** table (not legacy `ICSLog`):

| Legacy / doc name | ICS column |
|-------------------|------------|
| `itemid` | `bookid` |
| `patronid` | `cardid` |
| `transtime` | `createdat` |
| `functionality = Issue` | `status = 'issue'` AND `type = 'issue'` |

### Seeded report codes

| Code | Name | Typical use |
|------|------|-------------|
| `issue` | Issue Report | Issues in date range |
| `return` | Return Report | Returns in date range |
| `renew` | Renew Report | Renews in date range |
| `overdue` | Overdue Report | Items issued but not returned as of a date |

After seeding, IDs are usually **1–4** (confirm with `GET /reports`).

---

## 2. Architecture

### High-level flow

```mermaid
sequenceDiagram
    participant UI as React UI
    participant API as Express /api/v1/reports
    participant Svc as reportService
    participant DB as MySQL

    UI->>API: GET /reports (sidebar list)
    API->>DB: active reports
    API-->>UI: items[]

    UI->>API: GET /reports/:id
    API->>DB: report + report_filters
    API-->>UI: report, filters[], placeholders[]

    UI->>API: POST /reports/:id/execute
    API->>Svc: validate filters, build SQL
    Svc->>DB: parameterized SELECT + COUNT
    API-->>UI: columns[], rows[], pagination

    UI->>API: POST /reports/:id/export
    API-->>UI: binary PDF or XLSX
```

### Backend folder structure

```
src/modules/reports/
├── routes.js                 # Express routes + auth
├── controllers/
│   └── reportController.js   # HTTP layer
├── services/
│   └── reportService.js      # Business logic, SQL run, export
├── validators/
│   └── reportValidator.js    # Joi + merge flat body → filters
├── utils/
│   ├── queryValidator.js     # SELECT-only, #placeholder# → ?
│   ├── filterValues.js       # Required checks, dates (IST), aliases
│   └── reportAccess.js       # instituteId + user institute access
└── constants/
    └── standardReports.js    # Seed definitions for 4 reports
```

### Response envelope (all JSON endpoints)

```json
{
  "status": true,
  "message": "success",
  "data": { }
}
```

Errors:

```json
{
  "status": false,
  "message": "Human-readable error"
}
```

---

## 3. Database

### Tables

**`reports`** — report definition

| Column | Description |
|--------|-------------|
| `id` | Primary key |
| `report_code` | Unique code (`issue`, `return`, …) |
| `report_name` | Display name |
| `sidebar_name` | Label in navigation |
| `description` | Optional help text |
| `query_text` | SQL with `#placeholderName#` tokens |
| `is_active` | Show in sidebar when true |
| `allow_pdf` / `allow_excel` | Export flags |
| `sort_order` | Sidebar ordering |

**`report_filters`** — one row per filter control

| Column | Description |
|--------|-------------|
| `report_id` | FK → reports |
| `label_name` | UI label ("Institute", "From Date") |
| `placeholder_name` | Key in JSON body (`instituteId`, `fromDate`) |
| `filter_type` | `date`, `text`, `dropdown`, `number`, `checkbox`, `date_range` |
| `is_required` | Validation |
| `dropdown_query` | Optional SELECT for dropdown options |
| `dropdown_static_json` | Optional static `[{value, label}]` |
| `display_order` | Form field order |

**`report_execution_logs`** — audit trail

| Column | Description |
|--------|-------------|
| `report_id`, `users_id` | Who ran what |
| `filters_json` | Applied filters |
| `row_count`, `duration_ms` | Performance |
| `status` | `success` / `failed` |

### Migrations & seeders

```bash
npm run db:migrate
npm run db:seed:reports              # 4 standard reports + filters
npm run db:seed:reports-permissions  # Reports feature + role links
# or
npm run db:setup:reports
```

---

## 4. Standard reports (seeded)

### Issue / Return / Renew — shared filters

| placeholder_name | Label | Type | Required |
|------------------|-------|------|----------|
| `instituteId` | Institute | dropdown | Yes |
| `fromDate` | From Date | date | Yes |
| `toDate` | To Date | date | Yes |
| `terminalId` | Terminal | dropdown | No |
| `cardid` | Patron ID | text | No |
| `bookid` | Item ID | text | No |
| `username` | Operator Username | text | No |

### Overdue — filters

| placeholder_name | Label | Required | Notes |
|------------------|-------|----------|-------|
| `instituteId` | Institute | Yes | |
| `asOfDate` | As Of Date | Yes* | *Can be derived from `toDate` if omitted |
| `terminalId` | Terminal | No | |
| `cardid` | Patron ID | No | |
| `bookid` | Item ID | No | |

**Important:** Overdue does **not** use `fromDate`/`toDate` in the stored query. Sending only `toDate` is supported: the backend maps it to `asOfDate` (cutoff = end of that day, IST).

---

## 5. Backend API reference

All routes require header: `Authorization: Bearer <accessToken>`  
(except login).

| Method | Path | Permission | Purpose |
|--------|------|------------|---------|
| `GET` | `/reports` | Reports + VIEW | Sidebar list |
| `GET` | `/reports/:id` | Reports + VIEW | Report + filters metadata |
| `GET` | `/reports/:id/filters/:filterId/options?instituteId=` | Reports + VIEW | Dropdown options |
| `POST` | `/reports/:id/execute` | Reports + VIEW | Run report (paginated) |
| `POST` | `/reports/:id/export` | Reports + VIEW | Download PDF/Excel |
| `POST` | `/reports` | Reports + CREATE | Create report (admin) |
| `PUT` | `/reports/:id` | Reports + UPDATE | Update report (admin) |
| `DELETE` | `/reports/:id` | Reports + DELETE | Delete report (admin) |

---

## 6. Request & response contracts

### 6.1 List reports — `GET /reports`

**Response `data`:**

```json
{
  "items": [
    {
      "id": 1,
      "report_code": "issue",
      "report_name": "Issue Report",
      "sidebar_name": "Issue Report",
      "description": "...",
      "sort_order": 1,
      "allow_pdf": true,
      "allow_excel": true
    }
  ]
}
```

Use this to build the **Reports** section of the sidebar (only `is_active` reports are returned).

---

### 6.2 Report details — `GET /reports/:id`

**Response `data`:**

```json
{
  "report": {
    "id": 1,
    "report_code": "issue",
    "report_name": "Issue Report",
    "sidebar_name": "Issue Report",
    "description": "...",
    "sort_order": 1,
    "allow_pdf": true,
    "allow_excel": true,
    "is_active": true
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
  "placeholders": ["instituteId", "fromDate", "toDate", "terminalId", "cardid", "bookid", "username"]
}
```

React uses `filters` to render the form dynamically.  
`filters[].id` is needed for **dropdown options** URL (`filterId`).

---

### 6.3 Execute — `POST /reports/:id/execute`

#### Request body (recommended shape)

```json
{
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
}
```

#### Flat body (also supported)

Filter fields may be sent at the **root** of the JSON; the server merges them into `filters`:

```json
{
  "instituteId": 1,
  "fromDate": "2026-05-01",
  "toDate": "2026-05-15",
  "pagination": { "page": 1, "pageSize": 50 }
}
```

#### Field aliases (backend normalizes)

| Canonical | Also accepted |
|-----------|----------------|
| `instituteId` | `institute_id`, `insid` |
| `fromDate` | `from`, `start_date`, `startDate` |
| `toDate` | `to`, `end_date`, `endDate` |
| `asOfDate` | `as_of_date`, `as_of`, or fallback from `toDate` / `fromDate` |
| `terminalId` | `terminal_id`, `terminalid` |
| `cardid` | `patronid`, `card_id` |
| `bookid` | `itemid`, `book_id` |

Empty optional strings (`""`) are treated as **no filter**.

Dates: `YYYY-MM-DD` strings are interpreted in **IST** (start of day for `fromDate`, end of day for `toDate` / `asOfDate`).

#### Overdue example

```json
{
  "filters": {
    "instituteId": 1,
    "asOfDate": "2026-05-15"
  },
  "pagination": { "page": 1, "pageSize": 50 }
}
```

Or reuse transaction-style body (uses `toDate` as cutoff):

```json
{
  "instituteId": 1,
  "fromDate": "2026-05-01",
  "toDate": "2026-05-15",
  "pagination": { "page": 1, "pageSize": 50 }
}
```

#### Response `data`

```json
{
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
  "rows": [
    {
      "id": 12045,
      "institute_name": "Main Library",
      "itemid": "BK-10021",
      "patronid": "PAT-8891",
      "title": "Introduction to Algorithms",
      "transtime": "2026-05-14 11:22:10",
      "operator_username": "counter1"
    }
  ],
  "pagination": {
    "page": 1,
    "pageSize": 50,
    "totalRows": 238,
    "totalPages": 5
  },
  "meta": { "executionTimeMs": 84 }
}
```

- **`columns`** — derived from first row keys if data exists; empty array if no rows.
- **`pagination.pageSize`** — max **500**.
- **`sort.column`** — must match a safe SQL identifier (alphanumeric + underscore).

---

### 6.4 Dropdown options — `GET /reports/:id/filters/:filterId/options`

Query param: `instituteId` (required when dropdown SQL references `#instituteId#`).

**Response:**

```json
{
  "options": [
    { "value": 1, "label": "Default Institute" },
    { "value": 2, "label": "Branch Library" }
  ]
}
```

Call after user selects institute (for terminal dropdown).  
`filterId` is `report_filters.id` from `GET /reports/:id`, **not** the placeholder name.

---

### 6.5 Export — `POST /reports/:id/export`

```json
{
  "format": "excel",
  "filters": {
    "instituteId": 1,
    "fromDate": "2026-05-01",
    "toDate": "2026-05-15"
  }
}
```

`format`: `"excel"` | `"pdf"`.

Response is **binary** (not JSON):

- Excel: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- PDF: `application/pdf`
- Header: `Content-Disposition: attachment; filename="issue-report.xlsx"`

Export uses the same filter rules as execute (max **10,000** rows).

---

## 7. How execution works (security)

### Placeholders in stored SQL

Admin writes SQL with tokens:

```sql
WHERE t.institute_id = #instituteId#
  AND t.createdat BETWEEN #fromDate# AND #toDate#
```

### Runtime conversion

1. **Validate** query on create/update: `SELECT` only, no `DELETE`/`UNION`/comments/`;`, etc.
2. **Resolve** filter values (required fields, dates, institute access).
3. **Replace** each `#name#` with `?` and bind values (never string-concat user input).
4. **Count** query: `SELECT COUNT(*) FROM (<query without ORDER BY>) AS report_data`
5. **Data** query: append `LIMIT ? OFFSET ?`
6. **Log** execution to `report_execution_logs`
7. Optional: `SET SESSION MAX_EXECUTION_TIME = 10000` (10s)

### Institute access

User must be allowed to access `instituteId` (superadmin bypasses; others need `usersinstitutemap`).

---

## 8. Permissions

Feature permission name: **`Reports`**

| Action | Business permission |
|--------|---------------------|
| List, details, execute, export, dropdown | `VIEW` |
| Create report | `CREATE` |
| Update report | `UPDATE` |
| Delete report | `DELETE` |

Superadmin role bypasses checks.

Seed: `npm run db:seed:reports-permissions`

---

## 9. Setup & operations

```bash
# Install & env
cp .env.example .env   # set DB_*, ACCESS_TOKEN_SECRET, etc.

# Database
npm run db:migrate
npm run db:setup:reports

# Run API
npm run dev            # or npm start

# Verify
node src/scripts/test-reports-service.js
```

**Postman:** import `postman/ICS-Reports.postman_collection.json`  
Run: Login → List reports → Execute scenarios.

**Swagger:** `http://localhost:5014/api-docs`

---

## 10. React frontend guide

There is no React app in this backend repo; this section describes the **expected UI** aligned with the API and the original requirements doc.

### 10.1 Suggested routes

| Route | Screen |
|-------|--------|
| `/reports` | Optional reports hub |
| `/reports/:reportId` | Run report (filters + table) |
| `/settings/reports` | Admin: list / create / edit reports |

### 10.2 Suggested folder structure

```
src/
├── api/
│   └── reportsApi.js          # axios calls
├── pages/
│   ├── reports/
│   │   ├── ReportRunnerPage.jsx
│   │   └── ReportsSidebarSection.jsx
│   └── settings/
│       └── ManageReportsPage.jsx
├── components/reports/
│   ├── DynamicFilterForm.jsx  # maps filter_type → controls
│   ├── ReportDataTable.jsx    # dynamic columns from API
│   └── ReportExportButtons.jsx
└── hooks/
    └── useReport.js
```

### 10.3 API client (`reportsApi.js`)

```javascript
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5014/api/v1"
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("accessToken");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const listReports = () => api.get("/reports");

export const getReport = (id) => api.get(`/reports/${id}`);

export const getFilterOptions = (reportId, filterId, instituteId) =>
  api.get(`/reports/${reportId}/filters/${filterId}/options`, {
    params: { instituteId }
  });

export const executeReport = (id, body) =>
  api.post(`/reports/${id}/execute`, body);

export const exportReport = async (id, body) => {
  const res = await api.post(`/reports/${id}/export`, body, {
    responseType: "blob"
  });
  return res;
};
```

### 10.4 User flow (report runner)

```mermaid
flowchart TD
    A[Mount ReportRunnerPage] --> B[GET /reports/:id]
    B --> C[Build empty filter state from filters[]]
    C --> D[Render DynamicFilterForm]
    D --> E{User clicks Go}
    E --> F[POST /reports/:id/execute]
    F --> G[ReportDataTable shows rows + pagination]
    G --> H{Export?}
    H -->|Excel/PDF| I[POST /export blob download]
```

### 10.5 Dynamic filter form

Map `filter_type` → control:

| filter_type | React control |
|-------------|---------------|
| `date` | Date picker → string `YYYY-MM-DD` |
| `date_range` | Two date pickers → `fromDate` + `toDate` (if one placeholder split in admin config, use two filter rows) |
| `text` | `<input type="text" />` |
| `number` | `<input type="number" />` |
| `checkbox` | `<input type="checkbox" />` → `true`/`false` |
| `dropdown` | `<select>` — load options from API or static JSON |

**State shape** (keys = `placeholder_name`):

```javascript
const [filterValues, setFilterValues] = useState({
  instituteId: "",
  fromDate: "",
  toDate: "",
  terminalId: "",
  cardid: "",
  bookid: "",
  username: ""
});
```

**Submit payload:**

```javascript
await executeReport(reportId, {
  filters: filterValues,
  pagination: { page, pageSize },
  sort: sortColumn ? { column: sortColumn, direction: sortDir } : undefined
});
```

### 10.6 Dropdown loading pattern

When `instituteId` changes:

1. Find terminal filter row: `filters.find(f => f.placeholder_name === 'terminalId')`.
2. If it has `dropdown_query`, call:

   `GET /reports/:reportId/filters/:filterRow.id/options?instituteId=<selected>`

3. Set terminal options in local state.

Institute dropdown: call options on mount (filter row id for `instituteId`).

If `dropdown_static_json` is set, use it directly (no GET).

### 10.7 Report table

- **Columns:** use `data.columns` from execute response (or infer from `rows[0]`).
- **Pagination:** `totalPages`, `page`, `pageSize` from `data.pagination`.
- **Sort:** optional — send `sort: { column, direction }` on header click (column must exist in result set).
- **Empty state:** `rows.length === 0`.
- **Loading:** disable Go button while `execute` in flight.

### 10.8 Export (blob download)

```javascript
const downloadExport = async (format) => {
  const { data, headers } = await exportReport(reportId, {
    format,
    filters: filterValues
  });
  const disposition = headers["content-disposition"];
  const filename =
    disposition?.match(/filename="(.+)"/)?.[1] || `report.${format === "excel" ? "xlsx" : "pdf"}`;
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};
```

Show PDF/Excel buttons only when `report.allow_pdf` / `report.allow_excel` are true.

### 10.9 Sidebar integration

On app layout load (or after login):

```javascript
const { data } = await listReports();
const items = data.data.items; // note: successResponse wraps in data
// Render NavLink per item: to={`/reports/${item.id}`} label={item.sidebar_name}
```

Sort by `sort_order` (API already returns sorted).

### 10.10 Admin — manage reports screen

1. Form: name, sidebar name, description, query textarea, active, export flags.
2. Filter builder: add rows (label, placeholder, type, required, dropdown SQL).
3. On save: `POST /reports` or `PUT /reports/:id`.
4. Show validation errors from `message` (invalid SQL, etc.).
5. Optional: “Test run” button → `POST execute` with sample filters.

### 10.11 TypeScript types (optional)

```typescript
export interface ReportSummary {
  id: number;
  report_code: string;
  report_name: string;
  sidebar_name: string;
  sort_order: number;
  allow_pdf: boolean;
  allow_excel: boolean;
}

export interface ReportFilter {
  id: number;
  label_name: string;
  placeholder_name: string;
  filter_type: "date" | "text" | "dropdown" | "number" | "checkbox" | "date_range";
  is_required: boolean;
  display_order: number;
  dropdown_query?: string | null;
  dropdown_static_json?: { value: string | number; label: string }[] | null;
}

export interface ExecuteReportResponse {
  report: { id: number; report_code: string; report_name: string };
  appliedFilters: Record<string, unknown>;
  columns: { key: string; label: string }[];
  rows: Record<string, unknown>[];
  pagination: { page: number; pageSize: number; totalRows: number; totalPages: number };
  meta: { executionTimeMs: number };
}
```

---

## 11. Admin: create custom reports

**POST `/reports`**

```json
{
  "report_code": "my_custom_report",
  "report_name": "My Custom Report",
  "sidebar_name": "Custom",
  "description": "Optional",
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
      "display_order": 1
    }
  ]
}
```

Rules for `query_text`:

- Must start with `SELECT`
- Use `#placeholderName#` matching `placeholder_name` in filters
- No comments, no semicolons, no DML/DDL keywords

---

## 12. Troubleshooting

| Error | Cause | Fix |
|-------|--------|-----|
| `Institute is required (use filters.instituteId...)` | Missing `instituteId` in body | Send `filters.instituteId` or flat `instituteId` / `insid` |
| `As Of Date is required` | Overdue without `asOfDate` or `toDate` | Add `asOfDate` or `toDate` |
| `401` | No/invalid token | Login first; set Bearer header |
| `403` Feature permission 'Reports' not found | Permissions not seeded | `npm run db:seed:reports-permissions` |
| `403` Unauthorized institute access | User not mapped to institute | Add `usersinstitutemap` or use allowed `instituteId` |
| `GET .../export` 404 | Wrong method | Export is **POST**, not GET |
| `format is required` | Export body missing `format` | `"format": "excel"` or `"pdf"` |
| Empty rows | No transactions in range | Widen dates or check `transaction` data |

---

## Quick reference — all four reports

| Report | POST execute URL | Required filters |
|--------|------------------|------------------|
| Issue | `/reports/1/execute` | `instituteId`, `fromDate`, `toDate` |
| Return | `/reports/2/execute` | same |
| Renew | `/reports/3/execute` | same |
| Overdue | `/reports/4/execute` | `instituteId`, `asOfDate` (or `toDate`) |

Replace numeric ids with values from `GET /reports` if your seed ids differ.

---

*Document version: aligned with ICS backend `src/modules/reports` as of dynamic reports implementation.*
