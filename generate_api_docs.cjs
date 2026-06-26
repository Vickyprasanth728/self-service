const ExcelJS = require('exceljs');
const path = require('path');

const endpoints = [
  // ── AUTH ──────────────────────────────────────────────────────────────────
  {
    sno: 1, module: 'Auth', method: 'POST', url: '/api/v1/auth/login',
    request: `{
  "username": "string (3–150 chars, required)",
  "password": "string (max 255 chars, required)"
}`,
    response: `200 OK
{
  "status": true,
  "message": "Logged in successfull...",
  "username": "string",
  "userId": "number",
  "image": "string | null",
  "accessToken": "string",
  "refreshToken": "string",
  "institutes": "array",
  "sidebar": "object"
}`,
    error: `400 – VALIDATION_ERROR
{
  "status": false,
  "code": "VALIDATION_ERROR",
  "message": "string",
  "errors": [{ "field": "string", "message": "string" }]
}
429 – Too Many Requests (rate limit)`
  },
  {
    sno: 2, module: 'Auth', method: 'POST', url: '/api/v1/auth/refresh',
    request: `{
  "refreshtoken": "string (required)"
}`,
    response: `200 OK
{
  "status": true,
  "message": "Token refreshed successfully",
  "data": {
    "accessToken": "string",
    "refreshToken": "string"
  }
}`,
    error: `400 – VALIDATION_ERROR
401 – Invalid / expired refresh token`
  },
  {
    sno: 3, module: 'Auth', method: 'POST', url: '/api/v1/auth/logout',
    request: `Headers: Authorization: Bearer <token>
Body:
{
  "refreshtoken": "string (required)"
}`,
    response: `200 OK
{
  "status": true,
  "message": "Logout successful",
  "data": {}
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED`
  },
  {
    sno: 4, module: 'Auth', method: 'POST', url: '/api/v1/auth/forgot-password',
    request: `{
  "email": "string (valid email, required)"
}`,
    response: `200 OK
{
  "status": true,
  "message": "<dynamic message>",
  "data": {}
}`,
    error: `400 – VALIDATION_ERROR
429 – Too Many Requests (rate limit)`
  },
  {
    sno: 5, module: 'Auth', method: 'POST', url: '/api/v1/auth/reset-password',
    request: `{
  "token": "string (32–128 chars, required)",
  "password": "string (6–255 chars, required)"
}`,
    response: `200 OK
{
  "status": true,
  "message": "<dynamic message>",
  "data": {}
}`,
    error: `400 – VALIDATION_ERROR
429 – Too Many Requests (rate limit)`
  },
  {
    sno: 6, module: 'Auth', method: 'GET', url: '/api/v1/auth/me',
    request: `Headers: Authorization: Bearer <token>
(No request body)`,
    response: `200 OK
{
  "status": true,
  "message": "Authenticated user context",
  "data": {
    "userid": "number",
    "role_id": "number",
    "username": "string"
  }
}`,
    error: `401 – UNAUTHORIZED
403 – FORBIDDEN`
  },

  // ── CRUD ──────────────────────────────────────────────────────────────────
  {
    sno: 7, module: 'CRUD', method: 'GET', url: '/api/v1/crud/:table',
    request: `Headers: Authorization: Bearer <token>
Query Params:
  page          (number, optional)
  pageSize      (number, optional)
  search / q / keyword (string, optional)
  sort_by       (string, optional)
  sort_dir      (asc | desc, optional)
  institute_id  (required for institute-scoped tables)
  + any additional filter columns

Supported tables: users, institute, role, sidebar, fpermissions,
bpermissions, businesssettings, businessinstitute,
institutesidebarsettings, errordetail, instituteerrormap,
screenconfig, flowconfig, terminal, transaction`,
    response: `200 OK
{
  "status": true,
  "count": "number",
  "data": [ { ...record fields... } ]
}`,
    error: `400 – Missing required filter
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 8, module: 'CRUD', method: 'GET', url: '/api/v1/crud/:table/:id',
    request: `Headers: Authorization: Bearer <token>
Path Params:
  table  (string)
  id     (number)`,
    response: `200 OK
{
  ...record fields...
}`,
    error: `400 – Bad Request
401 – UNAUTHORIZED
403 – FORBIDDEN
404 – NOT_FOUND`
  },
  {
    sno: 9, module: 'CRUD', method: 'POST', url: '/api/v1/crud/:table',
    request: `Headers: Authorization: Bearer <token>
Body: JSON with table-specific fields
(multipart/form-data for "users" table – supports image upload)`,
    response: `201 Created
{
  "success": true,
  "message": "Record created successfully"
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 10, module: 'CRUD', method: 'PUT', url: '/api/v1/crud/:table/:id',
    request: `Headers: Authorization: Bearer <token>
Path Params:
  table  (string)
  id     (number)
Body: JSON with fields to update
(multipart/form-data for "users" table)`,
    response: `200 OK
{
  "status": true,
  "message": "Record updated successfully",
  "data": { ...updated fields... }
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN
404 – NOT_FOUND`
  },
  {
    sno: 11, module: 'CRUD', method: 'DELETE', url: '/api/v1/crud/:table/:id',
    request: `Headers: Authorization: Bearer <token>
Path Params:
  table  (string)
  id     (number)`,
    response: `200 OK
{
  "status": true,
  "message": "Record deleted successfully",
  "data": {}
}`,
    error: `400 – Bad Request
401 – UNAUTHORIZED
403 – FORBIDDEN
404 – NOT_FOUND`
  },

  // ── CONFIG ────────────────────────────────────────────────────────────────
  {
    sno: 12, module: 'Config', method: 'GET', url: '/api/v1/config/business-settings',
    request: `Headers: Authorization: Bearer <token>
Query Params:
  institute_id / institute_terminal_id (number, required)
  terminal_id  (number, optional)`,
    response: `200 OK
{
  "status": true,
  "message": "Data retrieved successfully",
  "data": { ...business setting fields... }
}`,
    error: `400 – Missing required params
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 13, module: 'Config', method: 'GET', url: '/api/v1/config/sidebar',
    request: `Headers: Authorization: Bearer <token>
Query Params:
  institute_id / institute_terminal_id (number, required)
  terminal_id  (number, optional)`,
    response: `200 OK
{
  "status": true,
  "message": "Data retrieved successfully",
  "data": { ...sidebar config... }
}`,
    error: `400 – Missing required params
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 14, module: 'Config', method: 'GET', url: '/api/v1/config/screen',
    request: `Headers: Authorization: Bearer <token>
Query Params:
  institute_id / institute_terminal_id (number, required)
  terminal_id  (number, optional)`,
    response: `200 OK
{
  "status": true,
  "message": "Data retrieved successfully",
  "data": { ...screen config... }
}`,
    error: `400 – Missing required params
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 15, module: 'Config', method: 'GET', url: '/api/v1/config/flow',
    request: `Headers: Authorization: Bearer <token>
Query Params:
  institute_id / institute_terminal_id (number, required)
  terminal_id  (number, optional)`,
    response: `200 OK
{
  "status": true,
  "message": "Data retrieved successfully",
  "data": { ...flow config... }
}`,
    error: `400 – Missing required params
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 16, module: 'Config', method: 'GET', url: '/api/v1/config/settings',
    request: `Headers: Authorization: Bearer <token>
Query Params:
  institute_id / institute_terminal_id (number, required)
  terminal_id  (number, optional)`,
    response: `200 OK
{
  "status": true,
  "message": "Data retrieved successfully",
  "data": { ...settings config... }
}`,
    error: `400 – Missing required params
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 17, module: 'Config', method: 'PUT', url: '/api/v1/config/business-settings/control',
    request: `Headers: Authorization: Bearer <token>
Body:
{
  ...business setting fields...
  (lastmodifiedby auto-injected from token)
}`,
    response: `200 OK
{
  "status": true,
  "message": "Updated successfully"
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 18, module: 'Config', method: 'PUT', url: '/api/v1/config/institutesidebarsettings',
    request: `Headers: Authorization: Bearer <token>
Body:
{
  ...institute sidebar setting fields...
}`,
    response: `200 OK
{
  "status": true,
  "message": "Updated successfully"
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 19, module: 'Config', method: 'PUT', url: '/api/v1/config/instituteerrormap',
    request: `Headers: Authorization: Bearer <token>
Body:
{
  ...institute error map fields...
}`,
    response: `200 OK
{
  "status": true,
  "message": "Updated successfully"
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 20, module: 'Config', method: 'PUT', url: '/api/v1/config/screenconfig/:id',
    request: `Headers: Authorization: Bearer <token>
Path Params:
  id (number)
Query Params:
  institute_id / institute_terminal_id (required)
  terminal_id (optional)
Body:
{
  "value": "any"
}`,
    response: `200 OK
{
  "status": true,
  "message": "Updated successfully"
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 21, module: 'Config', method: 'PUT', url: '/api/v1/config/flowconfig/:id',
    request: `Headers: Authorization: Bearer <token>
Path Params:
  id (number)
Query Params:
  institute_id / institute_terminal_id (required)
  terminal_id (optional)
Body:
{
  "value": "any"
}`,
    response: `200 OK
{
  "status": true,
  "message": "Updated successfully"
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },

  // ── DROPDOWN ──────────────────────────────────────────────────────────────
  {
    sno: 22, module: 'Dropdown', method: 'GET', url: '/api/v1/dropdown/institute',
    request: `Headers: Authorization: Bearer <token>
(No request body)`,
    response: `200 OK
{
  "status": true,
  "message": "",
  "data": [ { "id": "number", "name": "string", ...  } ]
}`,
    error: `401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 23, module: 'Dropdown', method: 'GET', url: '/api/v1/dropdown/roles',
    request: `Headers: Authorization: Bearer <token>
(No request body)`,
    response: `200 OK
{
  "status": true,
  "message": "",
  "data": [ { "id": "number", "name": "string", ... } ]
}`,
    error: `401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 24, module: 'Dropdown', method: 'GET', url: '/api/v1/dropdown/fpermissions',
    request: `Headers: Authorization: Bearer <token>
(No request body)`,
    response: `200 OK
{
  "status": true,
  "message": "",
  "data": [ { "id": "number", "name": "string", "parent_id": "number|null", ... } ]
}`,
    error: `401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 25, module: 'Dropdown', method: 'GET', url: '/api/v1/dropdown/bpermissions',
    request: `Headers: Authorization: Bearer <token>
(No request body)`,
    response: `200 OK
{
  "status": true,
  "message": "",
  "data": [ { "id": "number", "name": "string", "status": "string", ... } ]
}`,
    error: `401 – UNAUTHORIZED
403 – FORBIDDEN`
  },

  // ── FPERMISSIONS ──────────────────────────────────────────────────────────
  {
    sno: 26, module: 'FPermissions', method: 'GET', url: '/api/v1/fpermissions/nested',
    request: `Headers: Authorization: Bearer <token>
(No request body)`,
    response: `200 OK
{
  "status": true,
  "count": "number",
  "data": [ { ...nested feature permissions... } ]
}`,
    error: `401 – UNAUTHORIZED
403 – FORBIDDEN`
  },

  // ── JSON SETTINGS ─────────────────────────────────────────────────────────
  {
    sno: 27, module: 'JSON Settings', method: 'GET', url: '/api/v1/jsonsettings/',
    request: `Headers: Authorization: Bearer <token>
Query Params: any (passed directly to service)`,
    response: `200 OK
{
  "status": true,
  "message": "string",
  "count": "number",
  "data": [ { ...setting fields... } ]
}`,
    error: `401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 28, module: 'JSON Settings', method: 'GET', url: '/api/v1/jsonsettings/:id',
    request: `Headers: Authorization: Bearer <token>
Path Params:
  id (number)`,
    response: `200 OK
{
  "status": true,
  "message": "Data retrieved successfully",
  "data": { ...setting fields... }
}`,
    error: `401 – UNAUTHORIZED
403 – FORBIDDEN
404 – NOT_FOUND`
  },
  {
    sno: 29, module: 'JSON Settings', method: 'PUT', url: '/api/v1/jsonsettings/:id',
    request: `Headers: Authorization: Bearer <token>
Path Params:
  id (number)
Body:
{
  "value": "any"
}`,
    response: `200 OK
{
  "status": true,
  "message": "JSON settings updated successfully"
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },

  // ── RUNTIME (TRANSACTIONS) ────────────────────────────────────────────────
  {
    sno: 30, module: 'Runtime', method: 'POST', url: '/api/v1/runtime/lookupuser',
    request: `Headers: Authorization: Bearer <token>
Body:
{
  "insid": "string | number (institute id or name, required)",
  "uid":   "string (patron card / barcode, required)"
}`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "patronid": "string",
  "name": "string",
  "department": "string",
  "email": "string",
  "mobile": "string",
  "photo": "string | null",
  "fine": "string",
  "limit": "string",
  "loaneditemscount": "string",
  "loaneditems": "array",
  "overdueitemscount": "string",
  "overdueitems": "array"
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – Unauthorized institute access`
  },
  {
    sno: 31, module: 'Runtime', method: 'POST', url: '/api/v1/runtime/lookupitemtitle',
    request: `Headers: Authorization: Bearer <token>
Body:
{
  "insid":  "string | number (required)",
  "itemid": ["string", "..."]  // non-empty array, required
}`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "data": [
    { "itemid": "string", "title": "string" }
  ]
}`,
    error: `400 – itemid must be a non-empty array
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 32, module: 'Runtime', method: 'POST', url: '/api/v1/runtime/checkoutitem',
    request: `Headers: Authorization: Bearer <token>
Body:
{
  "insid":      "string | number (required)",
  "patronid":   "string (required)",
  "itemid":     ["string", "..."]  // non-empty array, required
  "branch":     "string (required)",
  "system":     "string (required)",
  "university": "string (required)",
  "terminalid": "number (optional)"
}`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "patronid": "string",
  "data": [
    {
      "itemid":  "string",
      "title":   "string",
      "status":  "SUCCESS | FAIL",
      "duedate": "string",
      ...
    }
  ]
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 33, module: 'Runtime', method: 'POST', url: '/api/v1/runtime/checkinitem',
    request: `Headers: Authorization: Bearer <token>
Body:
{
  "insid":      "string | number (required)",
  "itemid":     ["string", "..."]  // non-empty array, required
  "branch":     "string (required)",
  "system":     "string (required)",
  "university": "string (required)",
  "terminalid": "number (optional)"
}`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "patronid": "string",
  "data": [ { ...checkin result per item... } ]
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 34, module: 'Runtime', method: 'POST', url: '/api/v1/runtime/renewitem',
    request: `Headers: Authorization: Bearer <token>
Body:
{
  "insid":      "string | number (required)",
  "patronid":   "string (required)",
  "itemid":     ["string", "..."]  // non-empty array, required
  "branch":     "string (required)",
  "system":     "string (required)",
  "university": "string (required)",
  "terminalid": "number (optional)"
}`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "patronid": "string",
  "name": "string",
  "data": [ { ...renew result per item... } ]
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },

  // ── DASHBOARD ─────────────────────────────────────────────────────────────
  {
    sno: 35, module: 'Dashboard', method: 'GET', url: '/api/v1/dashboard/',
    request: `Headers: Authorization: Bearer <token>
Query Params:
  institute_id / insid (number or name, required)
  terminal_id / terminalid (number, optional)
  period (string: "today" | "week" | "month", optional)
  from, to (date strings, for custom range)`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "data": {
    "summary":           { "filters": {}, "issued": number, "returned": number, "renewed": number, "overdue": number },
    "totalTransactions": { "filters": {}, "labels": [...], "issue": [...], "return": [...], "renew": [...] },
    "peakActivity":      { "filters": {}, "labels": [...], "values": [...] },
    "recentIssues":      { "filters": {}, "items": [...] }
  }
}`,
    error: `400 – Missing required params
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 36, module: 'Dashboard', method: 'GET', url: '/api/v1/dashboard/summary',
    request: `Headers: Authorization: Bearer <token>
Query Params:
  institute_id / insid (required)
  terminal_id (optional)
  period / from / to (optional)`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "data": {
    "filters": {
      "institute_id":   "number",
      "institute_name": "string",
      "terminal_id":    "number | null",
      "period":         "string",
      "from":           "datetime",
      "to":             "datetime"
    },
    "issued":   "number",
    "returned": "number",
    "renewed":  "number",
    "overdue":  "number"
  }
}`,
    error: `400 – Missing required params
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 37, module: 'Dashboard', method: 'GET', url: '/api/v1/dashboard/total-transactions',
    request: `Headers: Authorization: Bearer <token>
Query Params:
  institute_id / insid (required)
  terminal_id (optional)
  period / from / to (optional)`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "data": {
    "filters": { ... },
    "labels": ["string"],
    "issue":  [number],
    "return": [number],
    "renew":  [number]
  }
}`,
    error: `400 – Missing required params
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 38, module: 'Dashboard', method: 'GET', url: '/api/v1/dashboard/peak-activity',
    request: `Headers: Authorization: Bearer <token>
Query Params:
  institute_id / insid (required)
  terminal_id (optional)
  period / from / to (optional)`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "data": {
    "filters": { ... },
    "labels": ["string"],
    "values": [number]
  }
}`,
    error: `400 – Missing required params
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 39, module: 'Dashboard', method: 'GET', url: '/api/v1/dashboard/recent-issues',
    request: `Headers: Authorization: Bearer <token>
Query Params:
  institute_id / insid (required)
  terminal_id (optional)
  period / from / to (optional)
  limit (number, 1–50, default 10)`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "data": {
    "filters": { ..., "limit": number },
    "items": [
      {
        "id":             "number",
        "institute_id":   "number",
        "institute_name": "string",
        "patronid":       "string",
        "cardid":         "string",
        "name":           "string",
        "department":     "string",
        "photo":          "string | null",
        "itemid":         "string",
        "bookid":         "string",
        "title":          "string",
        "duedate":        "string",
        "terminal_id":    "number | null",
        "createdat":      "datetime"
      }
    ]
  }
}`,
    error: `400 – Missing required params
401 – UNAUTHORIZED
403 – FORBIDDEN`
  },

  // ── REPORTS ───────────────────────────────────────────────────────────────
  {
    sno: 40, module: 'Reports', method: 'GET', url: '/api/v1/reports/',
    request: `Headers: Authorization: Bearer <token>
(No request body)`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "data": [ { ...report list items... } ]
}`,
    error: `401 – UNAUTHORIZED
403 – FORBIDDEN`
  },
  {
    sno: 41, module: 'Reports', method: 'GET', url: '/api/v1/reports/:id',
    request: `Headers: Authorization: Bearer <token>
Path Params:
  id (number – report id)
Query Params:
  includeQuery (boolean string, optional)`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "data": { ...report details + filters... }
}`,
    error: `401 – UNAUTHORIZED
403 – FORBIDDEN
404 – NOT_FOUND`
  },
  {
    sno: 42, module: 'Reports', method: 'GET', url: '/api/v1/reports/:id/filters/:filterId/options',
    request: `Headers: Authorization: Bearer <token>
Path Params:
  id       (report id)
  filterId (filter id)
Query Params: any (search / pagination context)`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "data": [ ...dropdown options... ]
}`,
    error: `401 – UNAUTHORIZED
403 – FORBIDDEN
404 – NOT_FOUND`
  },
  {
    sno: 43, module: 'Reports', method: 'POST', url: '/api/v1/reports/:id/execute',
    request: `Headers: Authorization: Bearer <token>
Path Params:
  id (number – report id)
Body:
{
  "filters":    { "key": "value", ... },
  "pagination": { "page": number, "pageSize": number (1–500) },
  "sort":       { "column": "string", "direction": "asc | desc" },
  "search":     "string (max 255)"
}`,
    response: `200 OK
{
  "status": true,
  "message": "success",
  "data": {
    "rows":     [...],
    "total":    "number",
    "page":     "number",
    "pageSize": "number"
  }
}`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN
404 – NOT_FOUND`
  },
  {
    sno: 44, module: 'Reports', method: 'POST', url: '/api/v1/reports/:id/export',
    request: `Headers: Authorization: Bearer <token>
Path Params:
  id (number – report id)
Body:
{
  "format":  "pdf | excel (required)",
  "filters": { "key": "value", ... },
  "search":  "string (optional)"
}`,
    response: `200 OK – Binary file download
Content-Type: application/pdf
  OR application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
Content-Disposition: attachment; filename="..."`,
    error: `400 – VALIDATION_ERROR
401 – UNAUTHORIZED
403 – FORBIDDEN
404 – NOT_FOUND`
  },

  // ── FINE PAYMENTS ─────────────────────────────────────────────────────────
  {
    sno: 45, module: 'Fine Payments', method: 'POST', url: '/api/v1/fines',
    request: `(No auth required)
Body:
{
  "patronid": "string | number (required)"
}`,
    response: `200 OK
{
  "success": true,
  "data": {
    "patron_id":    "string",
    "total_fine":   "number",
    "overdue_items": [
      { "itemid": "string", "title": "string", "fine": number, "barcode": "string", ... }
    ]
  }
}`,
    error: `400 – VALIDATION_ERROR
500 – INTERNAL_SERVER_ERROR`
  },
  {
    sno: 46, module: 'Fine Payments', method: 'POST', url: '/api/v1/fine-payments/create-qr',
    request: `(No auth required)
Body:
{
  "patronid":   "string | number (required)",
  "pay_amount": "number (optional – total to pay)",
  "items": [
    { "itemid": "string", "amount": number }
  ]  // optional allocation
}`,
    response: `200 OK
{
  "success":         true,
  "patronid":        "string",
  "pay_amount":      "number",
  "total_amount":    "number",
  "items":           [...],
  "allocated_items": [...],
  "qr_code_id":      "string",
  "payment_link_id": "string",
  "qr_image_url":    "string | null",
  "qr_image":        "string (base64 data URL)"
}`,
    error: `400 – VALIDATION_ERROR
500 – INTERNAL_SERVER_ERROR`
  },
  {
    sno: 47, module: 'Fine Payments', method: 'GET', url: '/api/v1/fine-payments/status/:paymentLinkId',
    request: `(No auth required)
Path Params:
  paymentLinkId (Razorpay QR code ID)`,
    response: `200 OK (PENDING)
{
  "success":         true,
  "status":          "PENDING",
  "total_amount":    number,
  "allocated_items": [...],
  "razorpay": {
    "qr_status":               "string",
    "close_reason":            "string | null",
    "payment_amount":          number,
    "payments_amount_received":number,
    "payments_count":          number
  }
}

200 OK (PAID)
{
  "success":         true,
  "status":          "SUCCESS",
  "total_amount":    number,
  "allocated_items": [...]
}`,
    error: `400 – Empty paymentLinkId
402 – Partial payment
404 – Transaction not found
502 – Razorpay amount mismatch`
  },
  {
    sno: 48, module: 'Fine Payments', method: 'PUT', url: '/api/v1/fine-payments/manual',
    request: `(No auth required)
Body (array or object with items):
[
  {
    "patronid":   "string (required)",
    "itemid":     "string (required)",
    "amount":     "number (> 0, required)",
    "manager_id": "string (optional, defaults to patronid)"
  }
]
OR: { "items": [...same array...] }

Note: All rows must share the same patronid;
amounts cannot exceed pending Koha fine per item.`,
    response: `200 OK
{
  "success":       true,
  "message":       "Manual fine update completed successfully",
  "patronid":      "string",
  "updated_count": "number",
  "items":         [...]
}`,
    error: `400 – VALIDATION_ERROR
500 – INTERNAL_SERVER_ERROR`
  },
  {
    sno: 49, module: 'Fine Payments', method: 'POST', url: '/api/v1/razorpay/webhook',
    request: `(No auth – Razorpay signature verified via header)
Headers: x-razorpay-signature: <hmac>
Body: Razorpay webhook event payload
{
  "event": "qr_code.credited | payment.captured",
  "payload": {
    "qr_code": { "entity": { "id": "..." } },
    "payment": { "entity": { "id": "...", "qr_code_id": "..." } }
  }
}`,
    response: `200 OK
{ "success": true }                           // processed
{ "success": true, "ignored": true }          // unrecognized event
{ "success": true, "duplicate": true }        // already SUCCESS
{ "success": true, "pending": true }          // not yet paid`,
    error: `400 – Invalid Razorpay signature (plain text: "Invalid signature")`
  },

  // ── HOME ──────────────────────────────────────────────────────────────────
  {
    sno: 50, module: 'Home', method: 'POST', url: '/api/v1/home/topusers',
    request: `(No auth required)
Body:
{
  "month": "number (1–12, required)",
  "year":  "number (2000–2100, required)",
  "limit": "number (1–100, required)"
}`,
    response: `200 OK
{
  "success": true,
  "data": [ ...top users from Koha... ]
}`,
    error: `400 – VALIDATION_ERROR
502 – Koha upstream error`
  },
  {
    sno: 51, module: 'Home', method: 'POST', url: '/api/v1/home/newarrivals',
    request: `(No auth required)
Body:
{
  "days": "number (1–365, required)"
}`,
    response: `200 OK
{
  "success": true,
  "data": [ ...new arrivals from Koha... ]
}`,
    error: `400 – VALIDATION_ERROR
502 – Koha upstream error`
  },

  // ── SETTINGS ──────────────────────────────────────────────────────────────
  {
    sno: 52, module: 'Settings', method: 'GET', url: '/api/v1/settings/default',
    request: `(No auth required)
Query Params:
  institute_id (number, required)
  terminal_id  (number, required)`,
    response: `200 OK
{
  "status": true,
  "data": {
    "kiosk_password":   "string",
    "university":       "string | null",
    "branch":           "string | null",
    "system":           "string | null",
    "card_reader_type": "string | null"
  }
}`,
    error: `400 – Missing / invalid params
404 – kiosk_password not configured / not found`
  },

  // ── SYSTEM ────────────────────────────────────────────────────────────────
  {
    sno: 53, module: 'System', method: 'GET', url: '/api/v1/system/terminal',
    request: `(No auth required)
Query Params:
  institute_id (number, required)
  page, pageSize, search (optional)`,
    response: `200 OK
{
  "status": true,
  "count": "number",
  "data": [
    { "id": "number", "institute_id": "number", "name": "string", "status": "string" }
  ]
}`,
    error: `400 – Missing / invalid institute_id`
  },

  // ── HEALTH ────────────────────────────────────────────────────────────────
  {
    sno: 54, module: 'Health', method: 'GET', url: '/api/v1/isrunning',
    request: `(No auth required)
(No request body)`,
    response: `200 OK
{
  "status":  true,
  "message": "Self Service backend is running",
  "data": {
    "service": "selfservice-backend",
    "uptime":  "number (seconds)"
  }
}`,
    error: `(No error – always 200 if server is up)`
  }
];

// ─── Excel Generation ───────────────────────────────────────────────────────

async function generate() {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SelfService API Docs';
  wb.created = new Date();

  // ── Colour Palette ──────────────────────────────────────────────────────
  const COLORS = {
    headerBg:   '1F3864',   // dark navy
    headerFg:   'FFFFFF',
    altRow:     'EEF2F8',
    white:      'FFFFFF',
    GET:        'D6E4F0',
    POST:       'D5F5E3',
    PUT:        'FEF9E7',
    DELETE:     'FADBD8',
    PATCH:      'E8DAEF',
    border:     'BDC3C7',
  };

  const methodColor = (m) => ({ GET: COLORS.GET, POST: COLORS.POST, PUT: COLORS.PUT, DELETE: COLORS.DELETE, PATCH: COLORS.PATCH }[m] || COLORS.white);

  // ── Column Definitions ──────────────────────────────────────────────────
  const columns = [
    { header: 'S.No',          key: 'sno',      width: 7  },
    { header: 'Module Name',   key: 'module',   width: 18 },
    { header: 'Method',        key: 'method',   width: 10 },
    { header: 'URL / Endpoint',key: 'url',      width: 52 },
    { header: 'Request Body / Params', key: 'request', width: 58 },
    { header: 'Response',      key: 'response', width: 60 },
    { header: 'Error Response',key: 'error',    width: 46 },
  ];

  // ── Helper: apply header style ──────────────────────────────────────────
  function styleHeader(row) {
    row.height = 28;
    row.eachCell((cell) => {
      cell.fill   = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.headerBg } };
      cell.font   = { bold: true, color: { argb: COLORS.headerFg }, size: 11, name: 'Calibri' };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      cell.border = {
        top:    { style: 'thin', color: { argb: COLORS.border } },
        bottom: { style: 'thin', color: { argb: COLORS.border } },
        left:   { style: 'thin', color: { argb: COLORS.border } },
        right:  { style: 'thin', color: { argb: COLORS.border } },
      };
    });
  }

  // ── Helper: apply data row style ────────────────────────────────────────
  function styleDataRow(row, rowIdx, method) {
    const bg = rowIdx % 2 === 0 ? COLORS.altRow : COLORS.white;
    const mColor = methodColor(method);
    row.height = 15;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const isMethod = (colNumber === 3);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: isMethod ? mColor : bg } };
      cell.font = { size: 10, name: 'Calibri', bold: isMethod };
      cell.alignment = { vertical: 'top', horizontal: colNumber <= 4 ? 'center' : 'left', wrapText: true };
      cell.border = {
        top:    { style: 'thin', color: { argb: COLORS.border } },
        bottom: { style: 'thin', color: { argb: COLORS.border } },
        left:   { style: 'thin', color: { argb: COLORS.border } },
        right:  { style: 'thin', color: { argb: COLORS.border } },
      };
    });
  }

  // ── Sheet 1: All Endpoints ───────────────────────────────────────────────
  const ws = wb.addWorksheet('API Documentation', {
    views: [{ state: 'frozen', ySplit: 2, xSplit: 0 }],
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  ws.columns = columns;

  // Title row
  ws.mergeCells('A1:G1');
  const titleCell = ws.getCell('A1');
  titleCell.value = 'SelfService Backend – API Request & Response Documentation';
  titleCell.fill  = { type: 'pattern', pattern: 'solid', fgColor: { argb: '0D1B2A' } };
  titleCell.font  = { bold: true, color: { argb: 'FFFFFF' }, size: 14, name: 'Calibri' };
  titleCell.alignment = { vertical: 'middle', horizontal: 'center' };
  ws.getRow(1).height = 34;

  // Header row
  const headerRow = ws.addRow(columns.map(c => c.header));
  styleHeader(headerRow);

  // Data rows
  endpoints.forEach((ep, i) => {
    const row = ws.addRow([ep.sno, ep.module, ep.method, ep.url, ep.request, ep.response, ep.error]);
    styleDataRow(row, i, ep.method);
    // auto-expand height based on line count of the tallest cell
    const lineCount = Math.max(
      ep.request.split('\n').length,
      ep.response.split('\n').length,
      ep.error.split('\n').length
    );
    row.height = Math.max(18, lineCount * 14);
  });

  // ── Sheet 2: Error Codes Reference ──────────────────────────────────────
  const wsErr = wb.addWorksheet('Error Codes Reference');
  wsErr.columns = [
    { header: 'HTTP Status', key: 'code',   width: 15 },
    { header: 'Error Code',  key: 'name',   width: 28 },
    { header: 'Description', key: 'desc',   width: 60 },
    { header: 'Typical Scenario', key: 'when', width: 55 },
  ];

  const errHeader = wsErr.addRow(['HTTP Status', 'Error Code', 'Description', 'Typical Scenario']);
  styleHeader(errHeader);

  const errData = [
    ['200', 'OK',                       'Request succeeded',                   'Normal successful response'],
    ['201', 'CREATED',                  'Resource created',                    'POST to /crud/:table'],
    ['400', 'VALIDATION_ERROR',         'Invalid request body or query params','Missing required fields, wrong types'],
    ['401', 'UNAUTHORIZED',             'Authentication failed',               'Missing/invalid/expired Bearer token'],
    ['402', 'PAYMENT_REQUIRED',         'Partial payment detected',            'Razorpay QR paid less than total amount'],
    ['403', 'FORBIDDEN',                'Insufficient permissions',            'Token valid but role lacks access'],
    ['404', 'NOT_FOUND',                'Resource not found',                  'Record ID does not exist'],
    ['429', 'RATE_LIMIT',               'Too many requests',                   'Login / forgot-password flood'],
    ['500', 'INTERNAL_SERVER_ERROR',    'Unexpected server error',             'Unhandled exception or DB failure'],
    ['502', 'INTERNAL_SERVER_ERROR',    'Upstream service error',              'Koha or Razorpay mismatch/unreachable'],
  ];

  errData.forEach((row, i) => {
    const r = wsErr.addRow(row);
    const bg = i % 2 === 0 ? COLORS.altRow : COLORS.white;
    r.eachCell({ includeEmpty: true }, (cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      cell.font = { size: 10, name: 'Calibri' };
      cell.alignment = { vertical: 'top', wrapText: true };
      cell.border = {
        top:    { style: 'thin', color: { argb: COLORS.border } },
        bottom: { style: 'thin', color: { argb: COLORS.border } },
        left:   { style: 'thin', color: { argb: COLORS.border } },
        right:  { style: 'thin', color: { argb: COLORS.border } },
      };
    });
    r.height = 20;
  });

  // ── Sheet 3: Summary ────────────────────────────────────────────────────
  const wsSummary = wb.addWorksheet('Summary');
  wsSummary.columns = [
    { header: 'S.No',        key: 'sno',    width: 7  },
    { header: 'Module',      key: 'module', width: 18 },
    { header: 'Method',      key: 'method', width: 10 },
    { header: 'Endpoint',    key: 'url',    width: 52 },
    { header: 'Auth Required', key: 'auth', width: 18 },
  ];

  const authMap = {
    'Auth': { login: false, refresh: false, logout: true, 'forgot-password': false, 'reset-password': false, me: true },
  };
  const noAuthEndpoints = new Set([45,46,47,48,49,50,51,52,53,54]);

  const sumHeader = wsSummary.addRow(['S.No', 'Module', 'Method', 'Endpoint', 'Auth Required']);
  styleHeader(sumHeader);

  endpoints.forEach((ep, i) => {
    const authRequired = !noAuthEndpoints.has(ep.sno) ? 'Bearer Token' : 'None';
    const r = wsSummary.addRow([ep.sno, ep.module, ep.method, ep.url, authRequired]);
    styleDataRow(r, i, ep.method);
    r.height = 18;
  });

  // ── Save ─────────────────────────────────────────────────────────────────
  const outPath = path.join(__dirname, 'API_Documentation.xlsx');
  await wb.xlsx.writeFile(outPath);
  console.log('✅  Generated:', outPath);
}

generate().catch(console.error);
