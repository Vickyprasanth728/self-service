/**
 * Per-table CRUD API rows — derived from crudService, crudValidationConfig, crudController.
 */

const PERM = {
  master: "MASTER_CONFIGURATION",
  runtime: "RUNTIME_TRANSACTIONS"
};

const ERR = {
  auth: `401: { "status": false, "message": "Missing or invalid authorization header" }
403: { "status": false, "message": "Feature permission not assigned to role" }`,
  val: `400: { "status": false, "message": "<field> is mandatory" }
400: { "status": false, "message": "Invalid sort_by 'column'" }
409: { "status": false, "message": "username already exists" }`,
  nf: `404: { "status": false, "message": "Record not found" }
404: { "status": false, "message": "CRUD is not enabled for table 'xyz'" }`
};

const changeTrackerNote = `Change-tracker UPDATE (optional for all tables):
{
  "updates": { /* scalar fields to patch */ },
  "inserts": { /* relation keys to add — see table */ },
  "deletes": { /* relation keys to remove — see table */ }
}
Plain body (no tracker) is also accepted: { "field": "value" }`;

/** @param {object} t */
const crudTable = (t) => {
  const module = `CRUD — ${t.displayName}`;
  const base = `/api/v1/crud/${t.urlSegment}`;
  const feature = t.feature || PERM.master;
  const instituteQuery = t.instituteScoped
    ? `institute_id: number (required for non-superadmin)
page, limit (1-100), search, sort_by, sort_order`
    : `page, limit (1-100), search, sort_by, sort_order`;

  const listResponse = t.legacyList
    ? `{
  "status": true,
  "message": "${t.listMessage}",
  "count": 2,
  "data": ${t.listSample}
}`
    : `{
  "status": true,
  "totalRecords": 2,
  "totalPages": 1,
  "page": 1,
  "limit": 10,
  "data": ${t.listSample}
}`;

  const getByIdNote = t.legacyGet
    ? {
        supported: true,
        response: `{
  "status": true,
  "message": "${t.getMessage}",
  "data": ${t.getSample}
}`
      }
    : {
        supported: false,
        response: `404 Not supported — use GET list with filters. Only legacy tables support GET by id.`
      };

  const updateBody = t.updateBody || t.createBody;
  const updateTypes =
    (t.updateTypes || t.createTypes) +
    (t.changeTracker ? `\n\n${changeTrackerNote}\n${t.changeTracker}` : "\n\nPlain update: send fields directly in JSON body.");

  const rows = [
    {
      module,
      method: "GET",
      name: `List ${t.displayName}`,
      url: base,
      auth: "Yes — Bearer",
      permission: `${feature} + VIEW`,
      body: "—",
      bodyTypes: "—",
      query: instituteQuery,
      path: `table path: ${t.urlSegment} (registry: ${t.registryKey})`,
      successHttp: "200",
      response: listResponse,
      errorCodes: "400, 401, 403",
      errorResponse: ERR.val + "\n" + ERR.auth
    },
    {
      module,
      method: "GET",
      name: `Get ${t.displayName} by ID`,
      url: `${base}/:id`,
      auth: "Yes — Bearer",
      permission: `${feature} + VIEW`,
      body: "—",
      bodyTypes: "—",
      query: t.instituteScoped ? "institute_id (if scoped)" : "—",
      path: `id: number (required)${getByIdNote.supported ? "" : " — NOT SUPPORTED for this table"}`,
      successHttp: getByIdNote.supported ? "200" : "404",
      response: getByIdNote.response,
      errorCodes: "400, 401, 403, 404",
      errorResponse: ERR.nf
    },
    {
      module,
      method: "POST",
      name: `Create ${t.displayName}`,
      url: base,
      auth: "Yes — Bearer",
      permission: `${feature} + CREATE`,
      body: t.createBody,
      bodyTypes: t.createTypes,
      query: "—",
      path: `table: ${t.urlSegment}`,
      successHttp: "201",
      response: `{
  "success": true,
  "message": "Record created successfully"
}`,
      errorCodes: "400, 401, 403, 409",
      errorResponse: ERR.val + "\n" + ERR.auth + "\n" + ERR.val.replace("400", "409")
    },
    {
      module,
      method: "PUT",
      name: `Update ${t.displayName}`,
      url: `${base}/:id`,
      auth: "Yes — Bearer",
      permission: `${feature} + UPDATE`,
      body: updateBody,
      bodyTypes: updateTypes,
      query: "—",
      path: `id: number`,
      successHttp: "200",
      response: `{
  "status": true,
  "message": "Record updated successfully",
  "data": ${t.updateSample || t.getSample || "{ /* updated row fields */ }"}
}`,
      errorCodes: "400, 401, 403, 404",
      errorResponse: ERR.nf + "\n" + ERR.val
    },
    {
      module,
      method: "DELETE",
      name: `Delete ${t.displayName}`,
      url: `${base}/:id`,
      auth: "Yes — Bearer",
      permission: `${feature} + DELETE`,
      body: "—",
      bodyTypes: "—",
      query: "—",
      path: `id: number or comma-separated ids e.g. "1,2,3"`,
      successHttp: "200",
      response: `{
  "status": true,
  "message": "Record deleted successfully",
  "data": {}
}`,
      errorCodes: "400, 401, 403",
      errorResponse: ERR.val + "\n" + ERR.auth
    }
  ];

  if (t.urlAlias) {
    rows[0].path += `\nURL alias: /crud/${t.urlAlias}`;
    rows[2].path += `\nURL alias: /crud/${t.urlAlias}`;
  }

  return rows;
};

export const CRUD_API_ROWS = [
  ...crudTable({
    displayName: "Users",
    urlSegment: "users",
    urlAlias: "user",
    registryKey: "users",
    legacyList: true,
    legacyGet: true,
    listMessage: "Users retrieved successfully",
    getMessage: "User retrieved successfully",
    createBody: `{
  "username": "librarian01",
  "password": "1234",
  "email": "librarian@example.com",
  "mobileno": "9876543210",
  "role_id": 2,
  "status": true,
  "institute_id": [1, 2]
}`,
    createTypes: `username: string (required, unique)
password: string (required)
email: string (required, unique, email format)
mobileno: string (required, unique, exactly 10 digits)
role_id: number (required, FK → role.id)
status: boolean (required) — also 0/1 accepted
institute_id: number[] (required on create) — maps to usersinstitutemap
image: string (optional; or multipart file field "image" on POST)`,
    updateBody: `{
  "updates": {
    "username": "librarian01",
    "email": "librarian@example.com",
    "mobileno": "9876543210",
    "role_id": 2,
    "status": true,
    "password": "NewPass@123"
  },
  "inserts": { "institute_id": [2] },
  "deletes": { "institute_id": [1] }
}`,
    changeTracker: `users — inserts.institute_id / deletes.institute_id manage usersinstitutemap rows.
Use updates.* for scalar columns. Password hashed server-side.`,
    listSample: `[
  {
    "id": 1,
    "username": "superadmin",
    "email": "admin@example.com",
    "mobileno": "9000000001",
    "image": "/api/v1/uploads/users/superadmin.png",
    "password": "*******",
    "status": 1,
    "role_id": 1,
    "institute_id": [1]
  }
]`,
    getSample: `{
  "id": 1,
  "username": "superadmin",
  "email": "admin@example.com",
  "mobileno": "9000000001",
  "image": "/api/v1/uploads/users/superadmin.png",
  "password": "*******",
  "status": 1,
  "role_id": 1,
  "institute_id": [1]
}`
  }),

  ...crudTable({
    displayName: "Institute",
    urlSegment: "institute",
    registryKey: "institute",
    legacyList: true,
    legacyGet: true,
    listMessage: "Institute retrieved successfully",
    getMessage: "Data retrieved successfully",
    createBody: `{ "name": "Central Library", "status": true }`,
    createTypes: `name: string (required, unique)
status: boolean (required)`,
    listSample: `[{ "id": 1, "name": "Default Institute", "status": 1 }]`,
    getSample: `{ "id": 1, "name": "Default Institute", "status": 1 }`
  }),

  ...crudTable({
    displayName: "Roles",
    urlSegment: "role",
    urlAlias: "roles",
    registryKey: "role",
    legacyList: true,
    legacyGet: true,
    listMessage: "Roles retrieved successfully",
    getMessage: "Role retrieved successfully",
    createBody: `{ "name": "Librarian", "status": true, "permissions": [2, 114] }`,
    createTypes: `name: string (required, unique)
status: boolean (required)
permissions: number[] (optional) — FK fpermissions ids → rolefpermissions`,
    updateBody: `{
  "updates": { "name": "Librarian", "status": true },
  "inserts": { "permissions": [114] },
  "deletes": { "permissions": [2] }
}`,
    changeTracker: `role — inserts.permissions / deletes.permissions manage rolefpermissions.`,
    listSample: `[{ "id": 2, "name": "Librarian", "status": 1, "permissions": [2, 114] }]`,
    getSample: `{ "id": 2, "name": "Librarian", "status": 1, "permissions": [2, 114] }`
  }),

  ...crudTable({
    displayName: "Feature Permissions",
    urlSegment: "fpermissions",
    urlAlias: "fpermission",
    registryKey: "fpermissions",
    legacyList: true,
    legacyGet: true,
    listMessage: "FPermissions retrieved successfully",
    getMessage: "Data retrieved successfully",
    createBody: `{ "name": "Reports", "parent_id": null, "bpermissions_id": [4] }`,
    createTypes: `name: string (required)
parent_id: number | null (FK fpermissions)
bpermissions_id: number[] (optional) → fbpermissions on create`,
    updateBody: `{
  "updates": { "name": "Reports" },
  "inserts": { "bpermissions_id": [4] },
  "deletes": { "bpermissions_id": [3] }
}`,
    changeTracker: `fpermissions — inserts/deletes.bpermissions_id manage fbpermissions.`,
    listSample: `[{ "id": 3, "name": "Reports", "parent_id": null, "bpermissions_id": [4] }]`,
    getSample: `{ "id": 3, "name": "Reports", "parent_id": null, "bpermissions_id": [4] }`
  }),

  ...crudTable({
    displayName: "Business Permissions",
    urlSegment: "bpermissions",
    urlAlias: "bpermission",
    registryKey: "bpermissions",
    legacyList: true,
    legacyGet: true,
    listMessage: "BPermissions retrieved successfully",
    getMessage: "Data retrieved successfully",
    createBody: `{ "name": "Viewreports" }`,
    createTypes: `name: string (required, unique)`,
    listSample: `[{ "id": 4, "name": "VIEW" }]`,
    getSample: `{ "id": 4, "name": "VIEW" }`
  }),

  ...crudTable({
    displayName: "Sidebar",
    urlSegment: "sidebar",
    registryKey: "sidebar",
    legacyList: true,
    legacyGet: true,
    listMessage: "Sidebar retrieved successfully",
    getMessage: "Data retrieved successfully",
    createBody: `{
  "name": "Reports",
  "icon": "chart",
  "navigationtype": "route",
  "route": "/reports",
  "parent_id": null,
  "fpermissions_id": 3,
  "value": "Reports"
}`,
    createTypes: `name: string (required)
navigationtype: "group" | "route" | "flow" (required logic)
route: string (required if navigationtype=route)
flow: string (required if navigationtype=flow)
parent_id: number | null
fpermissions_id: number | null`,
    listSample: `[{
  "id": 10, "name": "Reports", "icon": "chart", "navigationtype": "route",
  "route": "/reports", "flow": null, "value": "Reports", "parent_id": null, "fpermissions_id": 3
}]`,
    getSample: `{ "id": 10, "name": "Reports", "icon": "chart", "navigationtype": "route", "route": "/reports", "parent_id": null, "fpermissions_id": 3 }`
  }),

  ...crudTable({
    displayName: "Business Settings",
    urlSegment: "businesssettings",
    registryKey: "businesssettings",
    legacyList: true,
    legacyGet: true,
    listMessage: "BusinessSettings retrieved successfully",
    getMessage: "Data retrieved successfully",
    createBody: `{
  "name": "MaxLoanDays",
  "value": "14",
  "data_type": "number",
  "options": null,
  "parent_id": null
}`,
    createTypes: `name: string (required)
data_type: string | number | boolean | json | options (required)
value, options, parent_id: optional`,
    listSample: `[{ "id": 5, "name": "MaxLoanDays", "value": "14", "options": null, "data_type": "number", "parent_id": null }]`,
    getSample: `{ "id": 5, "name": "MaxLoanDays", "value": "14", "data_type": "number", "parent_id": null }`
  }),

  ...crudTable({
    displayName: "Business Institute",
    urlSegment: "businessinstitute",
    registryKey: "businessinstitute",
    instituteScoped: true,
    legacyList: false,
    legacyGet: false,
    listMessage: "—",
    getMessage: "—",
    createBody: `{
  "business_id": 5,
  "institute_id": 1,
  "terminal_id": 1,
  "value": "14"
}`,
    createTypes: `business_id: number (required) — alias businesssettings_id accepted
institute_id: number (required)
terminal_id: number (optional)
value: string`,
    listSample: `[{
  "id": 1, "business_id": 5, "institute_id": 1, "terminal_id": 1, "value": "14",
  "businesssetting": { "id": 5, "name": "MaxLoanDays", "data_type": "number" },
  "institute": { "id": 1, "name": "Default Institute" },
  "terminal": { "id": 1, "name": "Counter-1" }
}]`
  }),

  ...crudTable({
    displayName: "Institute Sidebar Settings",
    urlSegment: "institutesidebarsettings",
    registryKey: "institutesidebarsettings",
    instituteScoped: true,
    legacyList: false,
    createBody: `{
  "institute_id": 1,
  "sidebar_id": 10,
  "terminal_id": 1,
  "name": "Reports",
  "navigationtype": "route",
  "route": "/reports",
  "value": "Reports"
}`,
    createTypes: `institute_id, sidebar_id: number (required)
navigationtype: route | flow | group
terminal_id: number (optional)`,
    listSample: `[{
  "id": 1, "institute_id": 1, "sidebar_id": 10, "terminal_id": 1,
  "name": "Reports", "navigationtype": "route", "route": "/reports",
  "sidebar": { "id": 10, "name": "Reports" }
}]`
  }),

  ...crudTable({
    displayName: "Error Detail",
    urlSegment: "errordetail",
    registryKey: "errordetail",
    legacyList: true,
    legacyGet: true,
    listMessage: "ErrorDetail retrieved successfully",
    getMessage: "Data retrieved successfully",
    createBody: `{ "code": "E001", "name": "Item not found" }`,
    createTypes: `code: string (required, unique)
name: string (required)`,
    listSample: `[{ "id": 1, "code": "E001", "name": "Item not found" }]`,
    getSample: `{ "id": 1, "code": "E001", "name": "Item not found" }`
  }),

  ...crudTable({
    displayName: "Institute Error Map",
    urlSegment: "instituteerrormap",
    registryKey: "instituteerrormap",
    instituteScoped: true,
    legacyList: false,
    createBody: `{ "institute_id": 1, "error_id": 1, "terminal_id": 1, "value": "Item not found" }`,
    createTypes: `institute_id, error_id: number (required)
terminal_id: number (optional)
value: string (required)`,
    listSample: `[{
  "id": 1, "institute_id": 1, "error_id": 1, "terminal_id": 1, "value": "Item not found",
  "errordetail": { "id": 1, "code": "E001", "name": "Item not found" }
}]`
  }),

  ...crudTable({
    displayName: "Screen Config",
    urlSegment: "screenconfig",
    registryKey: "screenconfig",
    instituteScoped: true,
    legacyList: true,
    legacyGet: true,
    listMessage: "ScreenConfig retrieved successfully",
    getMessage: "Data retrieved successfully",
    createBody: `{
  "institute_id": 1,
  "terminal_id": 1,
  "value": { "screenId": "checkout", "components": [] }
}`,
    createTypes: `institute_id: number (required)
terminal_id: number (optional)
value: string or object (stored as JSON string)`,
    listSample: `[{
  "id": 1, "institute_id": 1, "terminal_id": 1,
  "value": "{\\"screenId\\":\\"checkout\\",\\"components\\":[]}"
}]`,
    getSample: `{ "id": 1, "institute_id": 1, "terminal_id": 1, "value": "{\\"screenId\\":\\"checkout\\",\\"components\\":[]}" }`
  }),

  ...crudTable({
    displayName: "Flow Config",
    urlSegment: "flowconfig",
    registryKey: "flowconfig",
    instituteScoped: true,
    legacyList: true,
    legacyGet: true,
    listMessage: "FlowConfig retrieved successfully",
    getMessage: "Data retrieved successfully",
    createBody: `{
  "institute_id": 1,
  "terminal_id": 1,
  "value": { "flowId": "checkout", "steps": [], "transitions": {} }
}`,
    createTypes: `institute_id: number (required)
terminal_id: number (optional)
value: string or object (flow JSON)`,
    listSample: `[{
  "id": 1, "institute_id": 1, "terminal_id": 1,
  "value": "{\\"flowId\\":\\"checkout\\",\\"steps\\":[],\\"transitions\\":{}}"
}]`,
    getSample: `{ "id": 1, "institute_id": 1, "terminal_id": 1, "value": "{\\"flowId\\":\\"checkout\\",\\"steps\\":[],\\"transitions\\":{}}" }`
  }),

  ...crudTable({
    displayName: "Terminal",
    urlSegment: "terminal",
    registryKey: "terminal",
    instituteScoped: true,
    legacyList: true,
    legacyGet: true,
    listMessage: "Terminals retrieved successfully",
    getMessage: "Terminals retrieved successfully",
    createBody: `{ "institute_id": 1, "name": "Counter-1", "status": true }`,
    createTypes: `institute_id: number (required)
name: string (required, unique per institute)
status: boolean (optional, default true)`,
    listSample: `[{ "id": 1, "institute_id": 1, "name": "Counter-1" }]`,
    getSample: `{ "id": 1, "institute_id": 1, "name": "Counter-1" }`
  }),

  ...crudTable({
    displayName: "Transaction",
    urlSegment: "transaction",
    urlAlias: "transactions",
    registryKey: "transaction",
    feature: PERM.runtime,
    instituteScoped: true,
    legacyList: true,
    legacyGet: true,
    listMessage: "Transaction retrieved successfully",
    getMessage: "Terminals retrieved successfully",
    createBody: `{
  "institute_id": 1,
  "terminal_id": 1,
  "type": "issue",
  "cardid": "PAT001",
  "bookid": "BK001",
  "title": "Sample Book",
  "status": "issue",
  "duedate": "2026-06-01",
  "fine": 0,
  "remarks": ""
}`,
    createTypes: `institute_id, type, cardid, bookid, title, status: required
status enum: issue | return | renew | fail
duedate: date (optional)
fine: number`,
    listSample: `[{
  "id": 1001, "institute_id": 1, "terminal_id": 1, "type": "issue",
  "cardid": "PAT001", "bookid": "BK001", "title": "Sample Book",
  "duedate": "2026-06-01T00:00:00.000Z", "fine": 0,
  "status": "issue", "remarks": ""
}]`,
    getSample: `{ "id": 1001, "institute_id": 1, "terminal_id": 1, "type": "issue", "cardid": "PAT001", "bookid": "BK001", "title": "Sample Book", "status": "issue", "fine": 0 }`
  })
];
