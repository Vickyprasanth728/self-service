/**
 * Self Service Backend — complete API catalog for documentation export.
 * Base path: /api/v1
 */
import { CRUD_API_ROWS } from "./crud-api-documentation-data.js";

export const DOC_META = {
  title: "Self Service Backend — Complete API Documentation",
  baseUrl: "http://localhost:5014/api/v1",
  generatedBy: "node src/scripts/generate-selfservice-api-docs.js"
};

export const HEADERS = [
  "S.No",
  "Module",
  "Method",
  "API Name",
  "Endpoint URL",
  "Auth Required",
  "Permission / Feature",
  "Request Body (JSON)",
  "Request Body (Data Types)",
  "Query Parameters",
  "Path Parameters",
  "Success HTTP",
  "Response (JSON / Body)",
  "Error HTTP Codes",
  "Error Response (JSON)"
];

const E = {
  auth401: `{ "status": false, "message": "Missing or invalid authorization header" }`,
  auth403: `{ "status": false, "message": "Feature permission not assigned to role" }`,
  val400: `{ "status": false, "message": "<validation message>", "errors": [{ "field": "...", "message": "..." }] }`,
  not404: `{ "status": false, "message": "Not found" }`,
  okWrap: (data) => `{ "status": true, "message": "success", "data": ${data} }`
};

/** @type {import('./generate-selfservice-api-docs.js').ApiRow[]} */
const BASE_API_CATALOG = [
  // ─── HEALTH ─────────────────────────────────────────────
  {
    module: "Health",
    method: "GET",
    name: "Service health check",
    url: "/api/v1/isrunning",
    auth: "No",
    permission: "—",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap('{ "service": "selfservice-backend", "uptime": 123.45 }'),
    errorCodes: "—",
    errorResponse: "—"
  },

  // ─── AUTHENTICATION ───────────────────────────────────────
  {
    module: "Authentication",
    method: "POST",
    name: "Login",
    url: "/api/v1/auth/login",
    auth: "No",
    permission: "—",
    body: `{
  "username": "superadmin",
  "password": "1234"
}`,
    bodyTypes: `username: string (required, 3-150 chars)
password: string (required, max 255)`,
    query: "—",
    path: "—",
    successHttp: "200",
    response: `{
  "status": true,
  "message": "Logged in successfull...",
  "username": "superadmin",
  "userId": 1,
  "image": null,
  "accessToken": "<JWT>",
  "refreshToken": "<JWT>",
  "institutes": [{ "id": 1, "name": "Default Institute" }]
}`,
    errorCodes: "401, 429",
    errorResponse: `{ "status": false, "message": "Invalid username or password" }`
  },
  {
    module: "Authentication",
    method: "POST",
    name: "Refresh access token",
    url: "/api/v1/auth/refresh",
    auth: "No",
    permission: "—",
    body: `{ "refreshtoken": "<refresh JWT>" }`,
    bodyTypes: "refreshtoken: string (required)",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap('{ "accessToken": "<JWT>", "refreshToken": "<JWT>" }'),
    errorCodes: "401",
    errorResponse: `{ "status": false, "message": "Invalid or expired refresh token" }`
  },
  {
    module: "Authentication",
    method: "POST",
    name: "Logout",
    url: "/api/v1/auth/logout",
    auth: "Yes — Bearer",
    permission: "—",
    body: `{ "refreshtoken": "<refresh JWT>" }`,
    bodyTypes: "refreshtoken: string (required)",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap("{}"),
    errorCodes: "401",
    errorResponse: E.auth401
  },
  {
    module: "Authentication",
    method: "POST",
    name: "Forgot password",
    url: "/api/v1/auth/forgot-password",
    auth: "No",
    permission: "—",
    body: `{ "email": "user@example.com" }`,
    bodyTypes: "email: string (required, valid email)",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap("{}"),
    errorCodes: "404, 429",
    errorResponse: `{ "status": false, "message": "Email not found" }`
  },
  {
    module: "Authentication",
    method: "POST",
    name: "Reset password",
    url: "/api/v1/auth/reset-password",
    auth: "No",
    permission: "—",
    body: `{ "token": "<hex from email>", "password": "NewPass@123" }`,
    bodyTypes: `token: string (required, 32-128 chars)
password: string (required, min 6)`,
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap("{}"),
    errorCodes: "400, 429",
    errorResponse: `{ "status": false, "message": "Invalid or expired token" }`
  },
  {
    module: "Authentication",
    method: "GET",
    name: "Current user context (auth/me)",
    url: "/api/v1/auth/me",
    auth: "Yes — Bearer",
    permission: "RUNTIME_TRANSACTIONS + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap('{ "userid": 1, "role_id": 1, "username": "superadmin" }'),
    errorCodes: "401, 403",
    errorResponse: E.auth401
  },

  // ─── DROPDOWN ───────────────────────────────────────────
  {
    module: "Dropdown",
    method: "GET",
    name: "Institute dropdown",
    url: "/api/v1/dropdown/institute",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap('[{ "value": 1, "label": "Default Institute" }]'),
    errorCodes: "401, 403",
    errorResponse: E.auth403
  },
  {
    module: "Dropdown",
    method: "GET",
    name: "Roles dropdown",
    url: "/api/v1/dropdown/roles",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap('[{ "value": 1, "label": "Superadmin" }]'),
    errorCodes: "401, 403",
    errorResponse: E.auth403
  },
  {
    module: "Dropdown",
    method: "GET",
    name: "Feature permissions dropdown",
    url: "/api/v1/dropdown/fpermissions",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap('[{ "value": 1, "label": "MASTER_CONFIGURATION" }]'),
    errorCodes: "401, 403",
    errorResponse: E.auth403
  },
  {
    module: "Dropdown",
    method: "GET",
    name: "Business permissions dropdown",
    url: "/api/v1/dropdown/bpermissions",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap('[{ "value": 4, "label": "VIEW" }]'),
    errorCodes: "401, 403",
    errorResponse: E.auth403
  },

  // ─── CONFIG / BUSINESS ──────────────────────────────────
  {
    module: "Config / Business",
    method: "GET",
    name: "Business settings (by institute/terminal)",
    url: "/api/v1/config/business-settings",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: `institute_id: number (required unless institute_terminal_id)
institute_terminal_id: number (optional — resolves institute+terminal)
terminal_id: number (optional)
id: number (optional — single business setting)
page, pageSize: pagination`,
    path: "Alias: /api/v1/business/business-settings, /config/get_business_settings",
    successHttp: "200",
    response: E.okWrap('{ "items": [], "pagination": {} }'),
    errorCodes: "400, 401, 403",
    errorResponse: `{ "status": false, "message": "institute_id or institute_terminal_id is required" }`
  },
  {
    module: "Config / Business",
    method: "GET",
    name: "Sidebar config for institute",
    url: "/api/v1/config/sidebar",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "institute_id (required), terminal_id, iss_id / institutesidebar_id",
    path: "Alias: /config/get_sidebar",
    successHttp: "200",
    response: E.okWrap('{ "sidebar": [] }'),
    errorCodes: "400, 401, 403",
    errorResponse: `{ "status": false, "message": "institute_id or institute_terminal_id is required" }`
  },
  {
    module: "Config / Business",
    method: "GET",
    name: "Screen config list",
    url: "/api/v1/config/screen",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "institute_id, terminal_id, id, page, pageSize, search",
    path: "Alias: /config/get_screen_config, /config/screenconfig",
    successHttp: "200",
    response: E.okWrap('{ "items": [] }'),
    errorCodes: "400, 401, 403",
    errorResponse: E.val400
  },
  {
    module: "Config / Business",
    method: "GET",
    name: "Flow config list",
    url: "/api/v1/config/flow",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "institute_id, terminal_id, id, page, pageSize",
    path: "Alias: /config/get_flow_config, /config/flowconfig",
    successHttp: "200",
    response: E.okWrap('{ "items": [] }'),
    errorCodes: "400, 401, 403",
    errorResponse: E.val400
  },
  {
    module: "Config / Business",
    method: "GET",
    name: "Settings config",
    url: "/api/v1/config/settings",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "institute_id, terminal_id",
    path: "Alias: /config/get_settings_config",
    successHttp: "200",
    response: E.okWrap("{}"),
    errorCodes: "400, 401, 403",
    errorResponse: E.val400
  },
  {
    module: "Config / Business",
    method: "GET",
    name: "Institute error map (legacy)",
    url: "/api/v1/config/instituteerrormap",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "institute_id, terminal_id, page, pageSize",
    path: "—",
    successHttp: "200",
    response: E.okWrap('{ "items": [] }'),
    errorCodes: "400, 401, 403",
    errorResponse: E.val400
  },
  {
    module: "Config / Business",
    method: "GET",
    name: "Institute sidebar settings (legacy)",
    url: "/api/v1/config/institutesidebarsettings",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "institute_id, terminal_id",
    path: "—",
    successHttp: "200",
    response: E.okWrap("{}"),
    errorCodes: "400, 401, 403",
    errorResponse: E.val400
  },
  {
    module: "Config / Business",
    method: "PUT",
    name: "Update business settings (control)",
    url: "/api/v1/config/business-settings/control",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + UPDATE",
    body: `{ "institute_id": 1, "terminal_id": null, "settings": [] }`,
    bodyTypes: "Payload per configService.updateControlBusinesssettings",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap("{}"),
    errorCodes: "400, 401, 403",
    errorResponse: E.val400
  },
  {
    module: "Config / Business",
    method: "PUT",
    name: "Update institute sidebar settings",
    url: "/api/v1/config/institutesidebarsettings",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + UPDATE",
    body: `{ "...": "sidebar assignment payload" }`,
    bodyTypes: "Per configService.updateControlISS",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap("{}"),
    errorCodes: "400, 401, 403",
    errorResponse: E.val400
  },
  {
    module: "Config / Business",
    method: "PUT",
    name: "Update institute error map",
    url: "/api/v1/config/instituteerrormap",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + UPDATE",
    body: `{ "...": "error map payload" }`,
    bodyTypes: "Per configService.updateControlInsErrMap",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap("{}"),
    errorCodes: "400, 401, 403",
    errorResponse: E.val400
  },
  {
    module: "Config / Business",
    method: "PUT",
    name: "Update screen config by id",
    url: "/api/v1/config/screenconfig/:id",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + UPDATE",
    body: `{ "value": "<json or text config>" }`,
    bodyTypes: "value: string/text (required in body)",
    query: "—",
    path: "id: number",
    successHttp: "200",
    response: E.okWrap("{}"),
    errorCodes: "400, 401, 403, 404",
    errorResponse: E.not404
  },
  {
    module: "Config / Business",
    method: "PUT",
    name: "Update flow config by id",
    url: "/api/v1/config/flowconfig/:id",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + UPDATE",
    body: `{ "value": "<flow json>" }`,
    bodyTypes: "value: string/text",
    query: "—",
    path: "id: number",
    successHttp: "200",
    response: E.okWrap("{}"),
    errorCodes: "400, 401, 403, 404",
    errorResponse: E.not404
  },

  // ─── FPERMISSIONS ───────────────────────────────────────
  {
    module: "Feature Permissions",
    method: "GET",
    name: "Nested feature permissions tree",
    url: "/api/v1/fpermissions/nested",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap('[{ "id": 1, "name": "...", "children": [] }]'),
    errorCodes: "401, 403",
    errorResponse: E.auth403
  },

  // ─── JSON SETTINGS ──────────────────────────────────────
  {
    module: "JSON Settings",
    method: "GET",
    name: "List JSON settings",
    url: "/api/v1/jsonsettings",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "search / filter query params per jsonSettingsService.list",
    path: "—",
    successHttp: "200",
    response: `{
  "status": true,
  "message": "...",
  "count": 10,
  "data": [{ "id": 1, "name": "...", "value": "..." }]
}`,
    errorCodes: "401, 403",
    errorResponse: E.auth403
  },
  {
    module: "JSON Settings",
    method: "GET",
    name: "Get JSON setting by id",
    url: "/api/v1/jsonsettings/:id",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "id: number",
    successHttp: "200",
    response: `{ "status": true, "message": "Data retrieved successfully", "data": { "id": 1, "name": "", "value": "" } }`,
    errorCodes: "401, 403, 404",
    errorResponse: E.not404
  },
  {
    module: "JSON Settings",
    method: "PUT",
    name: "Update JSON setting value",
    url: "/api/v1/jsonsettings/:id",
    auth: "Yes — Bearer",
    permission: "MASTER_CONFIGURATION + UPDATE",
    body: `{ "value": "{ \\"key\\": \\"value\\" }" }`,
    bodyTypes: "value: string (required) — JSON text stored in DB",
    query: "—",
    path: "id: number",
    successHttp: "200",
    response: `{ "status": true, "message": "JSON settings updated successfully" }`,
    errorCodes: "400, 401, 403, 404",
    errorResponse: E.not404
  },

  // ─── RUNTIME (LMS TRANSACTIONS) ─────────────────────────
  {
    module: "Runtime (LMS)",
    method: "POST",
    name: "Lookup patron / user",
    url: "/api/v1/runtime/lookupuser",
    auth: "Yes — Bearer",
    permission: "RUNTIME_TRANSACTIONS + VIEW",
    body: `{
  "uid": "PATRON001",
  "itemid": "optional",
  "insid": 1,
  "terminalid": 1
}`,
    bodyTypes: `uid: string (patron id)
itemid: string (optional)
insid: number | string (institute id or name)
terminalid: number (optional)`,
    query: "—",
    path: "—",
    successHttp: "200",
    response: `// Valid patron (SIP Patron Info / NCIP LookupUser):
{
  "status": true,
  "message": "success",
  "patronid": "PATRON001",
  "name": "John Doe",
  "department": "CS",
  "email": "john@example.com",
  "mobile": "9876543210",
  "photo": null,
  "fine": "25.00",
  "limit": "5",
  "loaneditemscount": "2",
  "loaneditems": [{ "itemid": "BK001", "title": "Book A", "duedate": "2026-06-01", "fine": "0" }],
  "overdueitemscount": "1",
  "overdueitems": [{ "itemid": "BK002", "title": "Book B", "duedate": "2026-04-01", "fine": "25.00" }]
}

// Invalid patron (HTTP 200, status false):
{
  "status": false,
  "message": "Invalid cardnumber",
  "patronid": "",
  "loaneditems": [],
  "overdueitems": []
}`,
    errorCodes: "400, 401, 403, 502",
    errorResponse: `{ "status": false, "message": "insid is invalid" }
{ "status": false, "message": "Unauthorized institute access" }
{ "status": false, "message": "No active terminal found for this institute..." }
{ "status": false, "message": "SIP LMS host/port configuration missing in business settings" }
{ "status": false, "message": "NCIP settings missing in businesssettings..." }
{ "status": false, "message": "LMS operation timeout" }`
  },
  {
    module: "Runtime (LMS)",
    method: "POST",
    name: "Lookup item title(s)",
    url: "/api/v1/runtime/lookupitemtitle",
    auth: "Yes — Bearer",
    permission: "RUNTIME_TRANSACTIONS + VIEW",
    body: `{
  "itemid": ["BK001", "BK002"],
  "insid": 1
}`,
    bodyTypes: `itemid: string[] (required, non-empty)
insid: number | string (required)`,
    query: "—",
    path: "—",
    successHttp: "200",
    response: `{
  "status": true,
  "message": "success",
  "data": [{ "itemid": "BK001", "title": "Book Title" }]
}`,
    errorCodes: "400, 401, 403",
    errorResponse: `{ "status": false, "message": "itemid must be a non-empty array" }`
  },
  {
    module: "Runtime (LMS)",
    method: "POST",
    name: "Checkout (issue) items",
    url: "/api/v1/runtime/checkoutitem",
    auth: "Yes — Bearer",
    permission: "RUNTIME_TRANSACTIONS + VIEW",
    body: `{
  "patronid": "CQR07",
  "itemid": [1556],
  "insid": "1",
  "branch": "Central Library",
  "system": "Self Service -4",
  "university": "SRM",
  "terminalid": 4
}`,
    bodyTypes: `patronid: string (required)
itemid: string[] | number[] (required)
insid: number | string (required)
branch: string (required)
system: string (required — kiosk/terminal label for Central Admin)
university: string (required)
terminalid: number (optional — local transaction log only)`,
    query: "—",
    path: "—",
    successHttp: "200",
    response: `{
  "status": true,
  "message": "success",
  "patronid": "PATRON001",
  "data": [{ "itemid": "BK001", "status": "SUCCESS", "title": "", "duedate": "" }]
}`,
    errorCodes: "400, 401, 403, 502",
    errorResponse: `{ "status": false, "message": "patronid is mandatory and must be string" }
{ "status": false, "message": "itemid must be a non-empty array" }
// Partial success (HTTP 200):
{ "status": true, "data": [{ "itemid": "BK001", "status": "SUCCESS", "title": "", "duedate": "2026-07-15" }, { "itemid": "BK002", "status": "FAIL", "title": "", "duedate": "2026-07-15", "remarks": "..." }] }`
  },
  {
    module: "Runtime (LMS)",
    method: "POST",
    name: "Check-in (return) items",
    url: "/api/v1/runtime/checkinitem",
    auth: "Yes — Bearer",
    permission: "RUNTIME_TRANSACTIONS + VIEW",
    body: `{
  "itemid": [1557],
  "insid": "1",
  "branch": "Central Library",
  "system": "Self Service -4",
  "university": "SRM",
  "terminalid": 4
}`,
    bodyTypes: `itemid: string[] | number[] (required)
insid: number | string (required)
branch: string (required)
system: string (required)
university: string (required)
terminalid: number (optional)`,
    query: "—",
    path: "—",
    successHttp: "200",
    response: `{
  "status": true,
  "message": "success",
  "patronid": "",
  "data": [{
    "itemid": "BK001",
    "status": "SUCCESS",
    "title": "Book Title",
    "fine": 0,
    "hold": false
  }]
}`,
    errorCodes: "400, 401, 403, 502",
    errorResponse: `{ "status": false, "message": "itemid must be a non-empty array" }
{ "status": true, "data": [{ "status": "FAIL", "remarks": "Checkin failed" }] }`
  },
  {
    module: "Runtime (LMS)",
    method: "POST",
    name: "Renew items",
    url: "/api/v1/runtime/renewitem",
    auth: "Yes — Bearer",
    permission: "RUNTIME_TRANSACTIONS + VIEW",
    body: `{
  "patronid": "CQR07",
  "itemid": [1557],
  "insid": "1",
  "branch": "Central Library",
  "system": "Self Service -4",
  "university": "SRM",
  "terminalid": 4
}`,
    bodyTypes: `patronid: string (required)
itemid: string[] | number[] (required)
insid, branch, system, university, terminalid: same as checkout`,
    query: "—",
    path: "—",
    successHttp: "200",
    response: `{
  "status": true,
  "message": "success",
  "patronid": "PATRON001",
  "name": "",
  "data": [{ "itemid": "BK001", "status": "SUCCESS", "title": "Book Title", "duedate": "2026-07-15" }]
}`,
    errorCodes: "400, 401, 403, 502",
    errorResponse: `{ "status": false, "message": "itemid must be a non-empty array" }
{ "status": false, "message": "patronid is mandatory and must be string" }
{ "status": true, "data": [{ "itemid": "BK001", "status": "FAIL", "title": "Book Title", "duedate": "2026-07-15", "remarks": "NO_MORE_RENEWALS" }] }
{ "status": false, "message": "LMS operation timeout" }`
  },

  // ─── FINE PAYMENTS (KOHA + RAZORPAY) ────────────────────
  {
    module: "Fine Payments",
    method: "POST",
    name: "Get patron fine details (Koha)",
    url: "/api/v1/fines",
    auth: "No",
    permission: "—",
    body: `{ "patronid": "K00001" }`,
    bodyTypes: "patronid: string (required)",
    query: "—",
    path: "—",
    successHttp: "200",
    response: `{
  "success": true,
  "data": {
    "user": { "patronid": "K00001", "fine": "50" },
    "loaned_items": [
      { "itemid": "BK001", "title": "Book A", "date_due": "2026-05-01", "fine": 0 }
    ],
    "overdue_items": [
      { "itemid": "BK002", "title": "Book B", "date_due": "2026-04-01", "fine": 25 }
    ],
    "total_outstanding": 25
  }
}`,
    errorCodes: "400, 502",
    errorResponse: `{ "status": false, "message": "patronid is required" }
Koha integration errors (502)`
  },
  {
    module: "Fine Payments",
    method: "POST",
    name: "Create Razorpay payment QR",
    url: "/api/v1/fine-payments/create-qr",
    auth: "No",
    permission: "—",
    body: `{
  "patronid": "K00001",
  "institute_id": 1,
  "terminal_id": 1,
  "pay_amount": 50.00,
  "items": [
    { "itemid": "BK002", "amount": 25.00 },
    { "itemid": "BK003", "amount": 25.00 }
  ]
}`,
    bodyTypes: `patronid: string (required)
institute_id: number (required — used to resolve Razorpay keys from businessinstitute)
terminal_id: number (required — used to resolve Razorpay keys from businessinstitute)
pay_amount: number (required, must equal sum of items[].amount)
items: array (required, non-empty)
  itemid: string (required, unique, must exist in Koha overdue_items)
  amount: number (required, > 0, <= pending fine per item)`,
    query: "—",
    path: "—",
    successHttp: "200",
    response: `{
  "success": true,
  "patronid": "K00001",
  "institute_id": 1,
  "terminal_id": 1,
  "pay_amount": 50,
  "total_amount": 50,
  "items": [{ "itemid": "BK002", "amount": 25 }],
  "allocated_items": [{ "itemid": "BK002", "amount": 25 }],
  "qr_code_id": "qr_xxxxxxxx",
  "payment_link_id": "qr_xxxxxxxx",
  "qr_image_url": "https://...",
  "qr_image": "data:image/png;base64,..."
}`,
    errorCodes: "400, 404, 502, 503",
    errorResponse: `{ "status": false, "message": "patronid is required" }
{ "status": false, "message": "institute_id is required and must be a positive integer" }
{ "status": false, "message": "terminal_id is required and must be a positive integer" }
{ "status": false, "message": "Terminal not found for the given institute_id" }
{ "status": false, "message": "Razorpay credentials are not configured for this institute_id and terminal_id in businessinstitute." }
{ "status": false, "message": "items is required and must be a non-empty array" }
{ "status": false, "message": "Duplicate itemid: BK002" }
{ "status": false, "message": "pay_amount must match the sum of item amounts" }
{ "status": false, "message": "Amount exceeds pending fine" }
{ "status": false, "message": "No pending fine amount" }
{ "status": false, "message": "Invalid itemid: BK999" }`
  },
  {
    module: "Fine Payments",
    method: "GET",
    name: "Payment status by QR / payment link id",
    url: "/api/v1/fine-payments/status/:paymentLinkId",
    auth: "No",
    permission: "—",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "paymentLinkId: Razorpay qr_code_id (e.g. qr_xxxxxxxx)",
    successHttp: "200",
    response: `{
  "success": true,
  "status": "PENDING",
  "total_amount": 50,
  "allocated_items": [{ "itemid": "BK002", "amount": 25 }],
  "razorpay": {
    "qr_status": "active",
    "payments_count": 0,
    "payments_amount_received": 0
  }
}

// After payment:
{
  "success": true,
  "status": "SUCCESS",
  "total_amount": 50,
  "allocated_items": [{ "itemid": "BK002", "amount": 25 }]
}`,
    errorCodes: "400, 402, 404, 502",
    errorResponse: `{ "status": false, "message": "payment reference id is required" }
{ "status": false, "message": "Payment transaction not found" }
{ "status": false, "message": "Payment amount received is less than requested total" }
{ "status": false, "message": "Razorpay QR amount does not match payment plan total" }`
  },
  {
    module: "Fine Payments",
    method: "POST",
    name: "Razorpay webhook",
    url: "/api/v1/razorpay/webhook",
    auth: "No (signature verified)",
    permission: "—",
    body: `Razorpay event JSON (raw body used for signature):
{
  "event": "qr_code.credited",
  "payload": { "qr_code": { "entity": { "id": "qr_xxx" } } }
}`,
    bodyTypes: `Header: x-razorpay-signature (required)
Events handled: qr_code.credited, payment.captured`,
    query: "—",
    path: "—",
    successHttp: "200",
    response: `{ "success": true }
{ "success": true, "duplicate": true }
{ "success": true, "ignored": true }
{ "success": true, "pending": true }`,
    errorCodes: "400",
    errorResponse: `HTTP 400 body text: Invalid signature`
  },

  // ─── DASHBOARD ──────────────────────────────────────────
  {
    module: "Dashboard",
    method: "GET",
    name: "Dashboard overview (all widgets)",
    url: "/api/v1/dashboard",
    auth: "Yes — Bearer",
    permission: "Dashboard + Viewdashboard",
    body: "—",
    bodyTypes: "—",
    query: `institute_id | insid: required
terminal_id | terminalid: optional
period: today | yesterday | last7days | last30days | custom
from, to: required if period=custom (YYYY-MM-DD)`,
    path: "—",
    successHttp: "200",
    response: E.okWrap('{ "summary": {}, "totalTransactions": {}, "peakActivity": {}, "recentIssues": {} }'),
    errorCodes: "400, 401, 403",
    errorResponse: `{ "status": false, "message": "institute_id is mandatory" }`
  },
  {
    module: "Dashboard",
    method: "GET",
    name: "Dashboard summary counts",
    url: "/api/v1/dashboard/summary",
    auth: "Yes — Bearer",
    permission: "Dashboard + Viewdashboard",
    body: "—",
    bodyTypes: "—",
    query: "Same as dashboard overview",
    path: "—",
    successHttp: "200",
    response: E.okWrap('{ "filters": {}, "issued": 0, "returned": 0, "renewed": 0, "overdue": 0 }'),
    errorCodes: "400, 401, 403",
    errorResponse: E.val400
  },
  {
    module: "Dashboard",
    method: "GET",
    name: "Total transactions chart",
    url: "/api/v1/dashboard/total-transactions",
    auth: "Yes — Bearer",
    permission: "Dashboard + Viewdashboard",
    body: "—",
    bodyTypes: "—",
    query: "Same as dashboard overview",
    path: "—",
    successHttp: "200",
    response: E.okWrap('{ "labels": [], "issue": [], "return": [], "renew": [] }'),
    errorCodes: "400, 401, 403",
    errorResponse: E.val400
  },
  {
    module: "Dashboard",
    method: "GET",
    name: "Peak activity chart",
    url: "/api/v1/dashboard/peak-activity",
    auth: "Yes — Bearer",
    permission: "Dashboard + Viewdashboard",
    body: "—",
    bodyTypes: "—",
    query: "Same as dashboard overview",
    path: "—",
    successHttp: "200",
    response: E.okWrap('{ "labels": [], "values": [] }'),
    errorCodes: "400, 401, 403",
    errorResponse: E.val400
  },
  {
    module: "Dashboard",
    method: "GET",
    name: "Recent issues list",
    url: "/api/v1/dashboard/recent-issues",
    auth: "Yes — Bearer",
    permission: "Dashboard + Viewdashboard",
    body: "—",
    bodyTypes: "—",
    query: "institute_id, period, from, to, limit (1-50, default 10)",
    path: "—",
    successHttp: "200",
    response: E.okWrap('{ "items": [{ "patronid", "title", "duedate", "name", "photo" }] }'),
    errorCodes: "400, 401, 403",
    errorResponse: E.val400
  },

  // ─── REPORTS ────────────────────────────────────────────
  {
    module: "Reports",
    method: "GET",
    name: "List active reports",
    url: "/api/v1/reports",
    auth: "Yes — Bearer",
    permission: "Reports + Report",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap('{ "items": [{ "id", "report_code", "report_name", "sidebar_name", "allow_pdf", "allow_excel" }] }'),
    errorCodes: "401, 403",
    errorResponse: E.auth403
  },
  {
    module: "Reports",
    method: "GET",
    name: "Report list (full)",
    url: "/api/v1/reportslist",
    auth: "Yes — Bearer",
    permission: "Reports + Report",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "—",
    successHttp: "200",
    response: E.okWrap(
      '{ "items": [{ "id", "report_code", "report_name", "sidebar_name", "description", "sort_order", "allow_pdf", "allow_excel", "is_active", "created_at" }] }'
    ),
    errorCodes: "401, 403",
    errorResponse: E.auth403
  },
  {
    module: "Reports",
    method: "GET",
    name: "Report details + filters",
    url: "/api/v1/reports/:id",
    auth: "Yes — Bearer",
    permission: "Reports + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "id: report id",
    successHttp: "200",
    response: E.okWrap('{ "report": {}, "filters": [], "placeholders": [] }'),
    errorCodes: "401, 403, 404",
    errorResponse: E.not404
  },
  {
    module: "Reports",
    method: "GET",
    name: "Filter dropdown options",
    url: "/api/v1/reports/:id/filters/:filterId/options",
    auth: "Yes — Bearer",
    permission: "Reports + VIEW",
    body: "—",
    bodyTypes: "—",
    query: "instituteId: number (when filter SQL uses #instituteId#)",
    path: "id, filterId (report_filters.id)",
    successHttp: "200",
    response: E.okWrap('{ "options": [{ "value", "label" }] }'),
    errorCodes: "400, 401, 403, 404",
    errorResponse: E.not404
  },
  {
    module: "Reports",
    method: "POST",
    name: "Execute Issue report",
    url: "/api/v1/reports/1/execute",
    auth: "Yes — Bearer",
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
    bodyTypes: `filters.instituteId: number (required)
filters.fromDate, toDate: YYYY-MM-DD (required)
Optional: terminalId, cardid, bookid, username
Flat body supported (root-level keys merged)
Aliases: insid, institute_id, from, to`,
    query: "—",
    path: "id=1 (issue; confirm via GET /reports)",
    successHttp: "200",
    response: E.okWrap('{ "report", "appliedFilters", "columns", "rows", "pagination", "meta" }'),
    errorCodes: "400, 401, 403",
    errorResponse: `{ "status": false, "message": "Institute is required (use filters.instituteId in POST body)" }`
  },
  {
    module: "Reports",
    method: "POST",
    name: "Execute Return report",
    url: "/api/v1/reports/2/execute",
    auth: "Yes — Bearer",
    permission: "Reports + VIEW",
    body: "Same as Issue execute",
    bodyTypes: "Same as Issue",
    query: "—",
    path: "id=2",
    successHttp: "200",
    response: "Same structure; status=return",
    errorCodes: "400, 401, 403",
    errorResponse: "Same as Issue execute"
  },
  {
    module: "Reports",
    method: "POST",
    name: "Execute Renew report",
    url: "/api/v1/reports/3/execute",
    auth: "Yes — Bearer",
    permission: "Reports + VIEW",
    body: "Same as Issue execute",
    bodyTypes: "Same as Issue",
    query: "—",
    path: "id=3",
    successHttp: "200",
    response: "Same structure; status=renew",
    errorCodes: "400, 401, 403",
    errorResponse: "Same as Issue execute"
  },
  {
    module: "Reports",
    method: "POST",
    name: "Execute Overdue report",
    url: "/api/v1/reports/4/execute",
    auth: "Yes — Bearer",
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
    bodyTypes: `instituteId: required
asOfDate: required (or send toDate — auto-mapped)
Optional: terminalId, cardid, bookid`,
    query: "—",
    path: "id=4",
    successHttp: "200",
    response: E.okWrap('{ "rows": [{ "overdue_days", "issued_at", "itemid", "patronid" }] }'),
    errorCodes: "400, 401, 403",
    errorResponse: `{ "status": false, "message": "As Of Date is required (use filters.asOfDate in POST body)" }`
  },
  {
    module: "Reports",
    method: "POST",
    name: "Export report (PDF / Excel)",
    url: "/api/v1/reports/:id/export",
    auth: "Yes — Bearer",
    permission: "Reports + VIEW",
    body: `{ "format": "excel", "filters": { "instituteId": 1, "fromDate": "...", "toDate": "..." } }`,
    bodyTypes: `format: "pdf" | "excel" (required)
filters: same as execute`,
    query: "—",
    path: "id",
    successHttp: "200",
    response: "Binary file (xlsx or pdf) — NOT JSON",
    errorCodes: "400, 401, 403",
    errorResponse: `{ "status": false, "message": "format must be pdf or excel" }`
  },
  {
    module: "Reports",
    method: "POST",
    name: "Create report (admin)",
    url: "/api/v1/reports",
    auth: "Yes — Bearer",
    permission: "Reports + CREATE",
    body: `{ "report_code", "report_name", "sidebar_name", "query_text", "filters": [] }`,
    bodyTypes: "See reports-module.md — SELECT only query_text",
    query: "—",
    path: "—",
    successHttp: "201",
    response: E.okWrap('{ "id", "report_code", "report_name" }'),
    errorCodes: "400, 401, 403",
    errorResponse: `{ "status": false, "message": "Invalid query: only SELECT statements are allowed" }`
  },
  {
    module: "Reports",
    method: "PUT",
    name: "Update report (admin)",
    url: "/api/v1/reports/:id",
    auth: "Yes — Bearer",
    permission: "Reports + UPDATE",
    body: "Partial report + filters array",
    bodyTypes: "Same as create (fields optional)",
    query: "—",
    path: "id",
    successHttp: "200",
    response: E.okWrap('{ "id" }'),
    errorCodes: "400, 401, 403, 404",
    errorResponse: E.not404
  },
  {
    module: "Reports",
    method: "DELETE",
    name: "Delete report (admin)",
    url: "/api/v1/reports/:id",
    auth: "Yes — Bearer",
    permission: "Reports + DELETE",
    body: "—",
    bodyTypes: "—",
    query: "—",
    path: "id",
    successHttp: "200",
    response: E.okWrap("{}"),
    errorCodes: "401, 403, 404",
    errorResponse: E.not404
  }
];

export const REPORT_FILTER_ROWS = [
  ["Report Code", "Report Name", "Filter #", "Label", "Placeholder", "Type", "Required", "Execute JSON Key", "Data Type", "Notes"],
  ["issue", "Issue Report", 1, "Institute", "instituteId", "dropdown", "Yes", "filters.instituteId", "number", ""],
  ["issue", "Issue Report", 2, "From Date", "fromDate", "date", "Yes", "filters.fromDate", "string YYYY-MM-DD", "IST start of day"],
  ["issue", "Issue Report", 3, "To Date", "toDate", "date", "Yes", "filters.toDate", "string YYYY-MM-DD", "IST end of day"],
  ["issue", "Issue Report", 4, "Terminal", "terminalId", "dropdown", "No", "filters.terminalId", "number | null", ""],
  ["issue", "Issue Report", 5, "Patron ID", "cardid", "text", "No", "filters.cardid", "string", "LIKE %"],
  ["issue", "Issue Report", 6, "Item ID", "bookid", "text", "No", "filters.bookid", "string", "LIKE %"],
  ["issue", "Issue Report", 7, "Operator", "username", "text", "No", "filters.username", "string", ""],
  ["return", "Return Report", 1, "Institute", "instituteId", "dropdown", "Yes", "filters.instituteId", "number", "Same as issue"],
  ["return", "Return Report", 2, "From Date", "fromDate", "date", "Yes", "filters.fromDate", "string", ""],
  ["return", "Return Report", 3, "To Date", "toDate", "date", "Yes", "filters.toDate", "string", ""],
  ["return", "Return Report", 4, "Terminal", "terminalId", "dropdown", "No", "filters.terminalId", "number | null", ""],
  ["return", "Return Report", 5, "Patron ID", "cardid", "text", "No", "filters.cardid", "string", ""],
  ["return", "Return Report", 6, "Item ID", "bookid", "text", "No", "filters.bookid", "string", ""],
  ["return", "Return Report", 7, "Operator", "username", "text", "No", "filters.username", "string", ""],
  ["renew", "Renew Report", 1, "Institute", "instituteId", "dropdown", "Yes", "filters.instituteId", "number", "Same as issue"],
  ["renew", "Renew Report", 2, "From Date", "fromDate", "date", "Yes", "filters.fromDate", "string", ""],
  ["renew", "Renew Report", 3, "To Date", "toDate", "date", "Yes", "filters.toDate", "string", ""],
  ["renew", "Renew Report", 4, "Terminal", "terminalId", "dropdown", "No", "filters.terminalId", "number | null", ""],
  ["renew", "Renew Report", 5, "Patron ID", "cardid", "text", "No", "filters.cardid", "string", ""],
  ["renew", "Renew Report", 6, "Item ID", "bookid", "text", "No", "filters.bookid", "string", ""],
  ["renew", "Renew Report", 7, "Operator", "username", "text", "No", "filters.username", "string", ""],
  ["overdue", "Overdue Report", 1, "Institute", "instituteId", "dropdown", "Yes", "filters.instituteId", "number", ""],
  ["overdue", "Overdue Report", 2, "As Of Date", "asOfDate", "date", "Yes", "filters.asOfDate", "string", "Or use toDate at root"],
  ["overdue", "Overdue Report", 3, "Terminal", "terminalId", "dropdown", "No", "filters.terminalId", "number | null", ""],
  ["overdue", "Overdue Report", 4, "Patron ID", "cardid", "text", "No", "filters.cardid", "string", ""],
  ["overdue", "Overdue Report", 5, "Item ID", "bookid", "text", "No", "filters.bookid", "string", ""]
];

export const CRUD_TABLES = [
  ["Table URL", "Registry Key", "Feature", "Institute Scoped", "Notes"],
  ["users / user", "users", "MASTER_CONFIGURATION", "No", "POST may use multipart for image"],
  ["institute", "institute", "MASTER_CONFIGURATION", "No", ""],
  ["role / roles", "role", "MASTER_CONFIGURATION", "No", ""],
  ["terminal", "terminal", "MASTER_CONFIGURATION", "Yes", "Requires institute_id on list"],
  ["transaction / transactions", "transaction", "RUNTIME_TRANSACTIONS", "Yes", ""],
  ["sidebar", "sidebar", "MASTER_CONFIGURATION", "No", ""],
  ["fpermissions / fpermission", "fpermissions", "MASTER_CONFIGURATION", "No", ""],
  ["bpermissions / bpermission", "bpermissions", "MASTER_CONFIGURATION", "No", ""],
  ["businesssettings", "businesssettings", "MASTER_CONFIGURATION", "No", ""],
  ["businessinstitute", "businessinstitute", "MASTER_CONFIGURATION", "Yes", ""],
  ["institutesidebarsettings", "institutesidebarsettings", "MASTER_CONFIGURATION", "Yes", ""],
  ["errordetail", "errordetail", "MASTER_CONFIGURATION", "No", ""],
  ["instituteerrormap", "instituteerrormap", "MASTER_CONFIGURATION", "Yes", ""],
  ["screenconfig", "screenconfig", "MASTER_CONFIGURATION", "Yes", ""],
  ["flowconfig", "flowconfig", "MASTER_CONFIGURATION", "Yes", ""]
];

/** Simplified export headers (re-exported for generator) */
export const SIMPLE_HEADERS = [
  "S.No",
  "Module",
  "Method",
  "API URL",
  "Auth",
  "Request Body",
  "Query Parameters",
  "Success Response",
  "Error Response"
];

/** Full catalog: base modules + per-table CRUD endpoints */
export const API_CATALOG = [...BASE_API_CATALOG, ...CRUD_API_ROWS];
