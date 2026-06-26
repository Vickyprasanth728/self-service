# ICS Backend — API Test Cases Documentation

| Field | Value |
|-------|-------|
| **Project** | Integrated Circulation System (ICS) Backend |
| **Version** | 1.0.0 |
| **Base URL** | `http://<host>:<port>/api/v1` (alias: `/v1`) |
| **Stack** | Node.js, Express, Sequelize, MySQL, JWT |
| **API Docs** | `GET /api/docs` (Swagger UI) |
| **Last Updated** | 2026-05-27 |

---

## Table of Contents

1. [Document Purpose](#1-document-purpose)
2. [Test Environment & Preconditions](#2-test-environment--preconditions)
3. [Conventions](#3-conventions)
4. [Global / Cross-Cutting Tests](#4-global--cross-cutting-tests)
5. [Health & Meta](#5-health--meta)
6. [Authentication](#6-authentication)
7. [Current User Context](#7-current-user-context)
8. [Generic CRUD APIs](#8-generic-crud-apis)
9. [Dropdown APIs](#9-dropdown-apis)
10. [Feature Permissions](#10-feature-permissions)
11. [Control Settings / Config](#11-control-settings--config)
12. [JSON Settings](#12-json-settings)
13. [Runtime / Circulation (SIP & NCIP)](#13-runtime--circulation-sip--ncip)
    - [13.0 Architecture & Routing](#130-architecture--routing)
    - [13.1 LMS Configuration Prerequisites](#131-lms-configuration-prerequisites)
    - [13.2 Book Details](#132-book-details-post-runtimebookdetails)
    - [13.3 Lookup User](#133-lookup-user-post-runtimelookupuser)
    - [13.4 Lookup Item Title](#134-lookup-item-title-post-runtimelookupitemtitle)
    - [13.5 Checkout / Issue](#135-checkout--issue-post-runtimecheckoutitem)
    - [13.6 Checkin / Return](#136-checkin--return-post-runtimecheckinitem)
    - [13.7 Renew](#137-renew-post-runtimerenewitem)
    - [13.8 Library Collection](#138-library-collection-getpost-runtimelibrarycollection)
    - [13.9 Transaction Audit Log](#139-transaction-audit-log-verification)
14. [Dashboard](#14-dashboard)
15. [Reports](#15-reports)
16. [Fine Payments & Razorpay (Koha)](#16-fine-payments--razorpay-koha)
17. [RFID Tagging](#17-rfid-tagging)
18. [UID Patron Lookup](#18-uid-patron-lookup)
19. [Test Data Matrix](#19-test-data-matrix)
20. [Traceability & Automation Notes](#20-traceability--automation-notes)
21. [Appendix C — SIP vs NCIP Protocol Matrix](#appendix-c--sip-vs-ncip-protocol-matrix)

---

## 1. Document Purpose

This document provides **API-level test cases** for the ICS backend. Each case is written for manual QA, Postman/Newman collections, or automated integration tests (e.g. Supertest/Jest).

**Scope:** Active routes under `src/routes/index.js` mounted at `/api/v1`.

**Out of scope:** Legacy routes in `routes/v1/` (not mounted by `src/app.js`).

---

## 2. Test Environment & Preconditions

| Item | Requirement |
|------|-------------|
| Server | Backend running (`npm start` or deployed instance) |
| Database | MySQL seeded with institutes, roles, permissions, terminals |
| License | Valid license file/config (otherwise all APIs return `403`) |
| LMS — SIP | SIP2 ACS reachable; `sipHost`, `sipPort`, credentials in `businessinstitute` per terminal |
| LMS — NCIP | NCIP HTTP endpoint reachable; NCIP templates + settings seeded (`npm run db:migrate`) |
| Koha API | `KOHA_TRANSACTION_API_BASE_URL` set for library collection & fine lookup |
| Razorpay | Test keys for fine payment QR/webhook tests |
| Email | SMTP configured for forgot-password (optional for negative tests) |
| Terminals | At least one active terminal per institute under test |
| Communication type | `businessinstitute.communicationType` = `SIP` or `NCIP` per institute+terminal |

### Standard test users (recommended seed)

| Role | Username | Purpose |
|------|----------|---------|
| Superadmin | `superadmin` | Full access, all institutes |
| Institute Admin | `instadmin` | Scoped to mapped institute(s) |
| Limited User | `viewer` | Role without specific permissions |
| Inactive User | `inactive_user` | `status: false` |
| No Institute Map | `noinst_user` | Active user with zero institute mapping |

### Standard headers

| Header | When |
|--------|------|
| `Content-Type: application/json` | All JSON bodies |
| `Authorization: Bearer <accessToken>` | Protected endpoints |
| `x-razorpay-signature` | Razorpay webhook only |

### Standard success envelope (most APIs)

```json
{
  "status": true,
  "message": "<string>",
  "data": { }
}
```

### Standard error envelope

```json
{
  "status": false,
  "message": "<string>",
  "errors": [{ "field": "<name>", "message": "<detail>" }]
}
```

---

## 3. Conventions

| Symbol | Meaning |
|--------|---------|
| **P0** | Critical — must pass for release |
| **P1** | High — core business flow |
| **P2** | Medium — edge cases, UX |
| **POS** | Positive test |
| **NEG** | Negative test |
| **SEC** | Security test |
| **BND** | Boundary test |

**TC ID format:** `TC-<MODULE>-<NNN>` (e.g. `TC-AUTH-001`)

---

## 4. Global / Cross-Cutting Tests

| TC ID | Type | Pri | Description | Steps | Expected |
|-------|------|-----|-------------|-------|----------|
| TC-GLB-001 | NEG | P0 | Invalid license | Call any API with expired/invalid license | `403`, `status: false` |
| TC-GLB-002 | NEG | P0 | Missing Authorization on protected route | `GET /crud/users` without header | `401`, message about missing/invalid authorization |
| TC-GLB-003 | NEG | P0 | Malformed Bearer token | `Authorization: Bearer invalidtoken` | `401` |
| TC-GLB-004 | NEG | P0 | Expired access token | Use expired JWT on protected route | `401` |
| TC-GLB-005 | SEC | P0 | RBAC — no feature permission | User without Reports permission calls `GET /reports` | `403`, feature/permission message |
| TC-GLB-006 | SEC | P1 | RBAC — superadmin bypass | Superadmin calls any permitted module | `200` (unless validation/business error) |
| TC-GLB-007 | NEG | P1 | Institute scope violation | Non-superadmin accesses another institute's data | `403` |
| TC-GLB-008 | BND | P2 | Request body > 1MB | POST large JSON body | `413` or rejection per Express limit |
| TC-GLB-009 | POS | P2 | CORS preflight | `OPTIONS` from allowed origin | Appropriate CORS headers |
| TC-GLB-010 | POS | P1 | `/v1` alias | Same request to `/api/v1/...` and `/v1/...` | Identical responses |

---

## 5. Health & Meta

### `GET /api/v1/isrunning`

| TC ID | Type | Pri | Description | Request | Expected |
|-------|------|-----|-------------|---------|----------|
| TC-HLT-001 | POS | P0 | Service liveness | No auth | `200`, `status: true`, `data.service` = `"ics-backend"`, `data.uptime` > 0 |
| TC-HLT-002 | POS | P2 | No auth required | No `Authorization` header | `200` |

---

## 6. Authentication

Base path: `/api/v1/auth`

### 6.1 `POST /auth/login`

| TC ID | Type | Pri | Description | Request Body | Expected |
|-------|------|-----|-------------|--------------|----------|
| TC-AUTH-001 | POS | P0 | Valid login | `{ "username": "superadmin", "password": "<valid>" }` | `200`, `status: true`, `accessToken`, `refreshToken`, `userId`, `institutes[]` |
| TC-AUTH-002 | NEG | P0 | Missing username | `{ "password": "x" }` | `400`, validation error on `username` |
| TC-AUTH-003 | NEG | P0 | Missing password | `{ "username": "superadmin" }` | `400`, validation error on `password` |
| TC-AUTH-004 | NEG | P0 | Username too short | `{ "username": "ab", "password": "x" }` | `400`, username min length 3 |
| TC-AUTH-005 | NEG | P0 | Invalid credentials | Wrong password | `401`, `"Invalid username or password"` |
| TC-AUTH-006 | NEG | P0 | Unknown user | Non-existent username | `401`, same message (no user enumeration in message) |
| TC-AUTH-007 | NEG | P0 | Inactive user | Valid creds for `status: false` user | `403`, `"User is inactive"` |
| TC-AUTH-008 | NEG | P0 | No institute mapping | User with no `users_institute_map` | `403`, `"No institute mapping found for user"` |
| TC-AUTH-009 | SEC | P1 | Rate limit | Repeated failed logins (> threshold) | `429` |
| TC-AUTH-010 | BND | P2 | Username max 150 chars | 151-char username | `400` |
| TC-AUTH-011 | BND | P2 | Password max 255 chars | 256-char password | `400` |

### 6.2 `POST /auth/refresh`

| TC ID | Type | Pri | Description | Request Body | Expected |
|-------|------|-----|-------------|--------------|----------|
| TC-AUTH-020 | POS | P0 | Valid refresh | `{ "refreshtoken": "<valid>" }` | `200`, new `accessToken` and `refreshToken` in `data` |
| TC-AUTH-021 | NEG | P0 | Missing refreshtoken | `{}` | `400` |
| TC-AUTH-022 | NEG | P0 | Invalid/expired refresh token | Invalid string | `401` or `400` per implementation |
| TC-AUTH-023 | NEG | P1 | Revoked refresh token | Token after logout | `401` |

### 6.3 `POST /auth/logout`

| TC ID | Type | Pri | Description | Headers / Body | Expected |
|-------|------|-----|-------------|----------------|----------|
| TC-AUTH-030 | POS | P0 | Valid logout | Bearer + `{ "refreshtoken": "<valid>" }` | `200`, `"Logout successful"` |
| TC-AUTH-031 | NEG | P0 | No JWT | Body only | `401` |
| TC-AUTH-032 | NEG | P0 | Missing refreshtoken | Bearer only | `400` |
| TC-AUTH-033 | POS | P1 | Refresh after logout | Use old refresh token | Fails (TC-AUTH-023) |

### 6.4 `POST /auth/forgot-password`

| TC ID | Type | Pri | Description | Request Body | Expected |
|-------|------|-----|-------------|--------------|----------|
| TC-AUTH-040 | POS | P1 | Valid email (user exists) | `{ "email": "user@example.com" }` | `200`, generic success message |
| TC-AUTH-041 | NEG | P1 | Invalid email format | `{ "email": "not-an-email" }` | `400` |
| TC-AUTH-042 | NEG | P1 | Email not found | Unknown email | `404` |
| TC-AUTH-043 | SEC | P1 | Rate limit | Many requests same IP | `429` |

### 6.5 `POST /auth/reset-password`

| TC ID | Type | Pri | Description | Request Body | Expected |
|-------|------|-----|-------------|--------------|----------|
| TC-AUTH-050 | POS | P1 | Valid token + password | `{ "token": "<32+ chars>", "password": "NewPass1" }` | `200`, success message |
| TC-AUTH-051 | NEG | P1 | Password too short | password length < 6 | `400` |
| TC-AUTH-052 | NEG | P1 | Token too short | token < 32 chars | `400` |
| TC-AUTH-053 | NEG | P1 | Expired/invalid token | Bad token | `400` |
| TC-AUTH-054 | POS | P1 | Login with new password | After reset, login | `200` |

---

## 7. Current User Context

### `GET /api/v1/auth/me`

| TC ID | Type | Pri | Description | Auth / RBAC | Expected |
|-------|------|-----|-------------|-------------|----------|
| TC-ME-001 | POS | P0 | Valid session | JWT + Dashboard `Viewdashboard` | `200`, `data.userid`, `data.role_id`, `data.username` |
| TC-ME-002 | NEG | P0 | No token | — | `401` |
| TC-ME-003 | NEG | P1 | Missing dashboard permission | JWT without permission | `403` |

---

## 8. Generic CRUD APIs

Base path: `/api/v1/crud/:table`

**Auth:** JWT + per-table RBAC (`checkCrudPermission`)

### 8.1 Supported tables

| Table | Alias(es) | Institute-scoped |
|-------|-----------|------------------|
| `users` | `user` | Yes |
| `institute` | — | No |
| `role` | `roles` | No |
| `sidebar` | — | No |
| `fpermissions` | `fpermission` | No |
| `bpermissions` | `bpermission` | No |
| `businesssettings` | — | No |
| `businessinstitute` | — | Yes |
| `institutesidebarsettings` | — | Yes |
| `errordetail` | — | No |
| `instituteerrormap` | — | Yes |
| `screenconfig` | — | Yes |
| `flowconfig` | — | Yes |
| `terminal` | — | Yes |
| `transaction` | `transactions` | Yes |

### 8.2 Common CRUD test cases (apply to each table)

Replace `{table}` with a supported table name (e.g. `users`, `institute`).

#### List — `GET /crud/{table}`

| TC ID | Type | Pri | Description | Query / Auth | Expected |
|-------|------|-----|-------------|--------------|----------|
| TC-CRUD-L-001 | POS | P0 | List with default pagination | `?page=1&limit=10` + valid JWT/RBAC | `200`, `data[]`, pagination fields |
| TC-CRUD-L-002 | POS | P1 | Search | `?search=keyword` | `200`, filtered results |
| TC-CRUD-L-003 | POS | P1 | Sort | `?sort_by=<col>&sort_order=asc` | `200`, ordered data |
| TC-CRUD-L-004 | BND | P1 | Page minimum | `?page=0` | `400` or normalized to 1 |
| TC-CRUD-L-005 | BND | P1 | Limit maximum | `?limit=101` | Capped/rejected at 100 |
| TC-CRUD-L-006 | NEG | P0 | No permission | User without View permission | `403` |
| TC-CRUD-L-007 | NEG | P0 | Invalid table | `/crud/invalid_table` | `404`, CRUD not enabled |
| TC-CRUD-L-008 | NEG | P1 | Invalid sort column | `?sort_by=nonexistent` | `400` |
| TC-CRUD-L-009 | SEC | P1 | Institute scope (scoped tables) | Non-superadmin, other `institute_id` | `403` or empty |

#### Get by ID — `GET /crud/{table}/:id`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-CRUD-G-001 | POS | P0 | Valid ID | `200`, `data` object |
| TC-CRUD-G-002 | NEG | P0 | Non-existent ID | `404` |
| TC-CRUD-G-003 | NEG | P1 | Invalid ID format | `400` |
| TC-CRUD-G-004 | NEG | P0 | No view permission | `403` |

#### Create — `POST /crud/{table}`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-CRUD-C-001 | POS | P0 | Valid payload (all mandatory fields) | `201`, success message |
| TC-CRUD-C-002 | NEG | P0 | Missing mandatory field | `400`, field mandatory message |
| TC-CRUD-C-003 | NEG | P0 | Wrong datatype | `400` |
| TC-CRUD-C-004 | NEG | P0 | Duplicate unique field | `409` |
| TC-CRUD-C-005 | NEG | P0 | Invalid foreign key | `400`, invalid FK message |
| TC-CRUD-C-006 | NEG | P0 | No create permission | `403` |
| TC-CRUD-C-007 | NEG | P1 | Invalid enum value | `400` |

#### Update — `PUT /crud/{table}/:id`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-CRUD-U-001 | POS | P0 | Valid partial/full update | `200`, updated record |
| TC-CRUD-U-002 | NEG | P0 | Record not found | `404` |
| TC-CRUD-U-003 | NEG | P0 | No update permission | `403` |
| TC-CRUD-U-004 | NEG | P1 | Unique constraint on update | `409` |
| TC-CRUD-U-005 | NEG | P1 | Circular hierarchy (sidebar/fpermissions) | `400` |

#### Delete — `DELETE /crud/{table}/:id`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-CRUD-D-001 | POS | P0 | Delete single record | `200`, success |
| TC-CRUD-D-002 | POS | P1 | Bulk delete comma-separated IDs | `200` |
| TC-CRUD-D-003 | NEG | P0 | No delete permission | `403` |
| TC-CRUD-D-004 | NEG | P1 | Delete non-existent | `404` |
| TC-CRUD-D-005 | NEG | P1 | FK constraint (child records exist) | `409` or `400` |

### 8.3 Table-specific validation test cases

#### `users`

| TC ID | Type | Pri | Description | Payload notes | Expected |
|-------|------|-----|-------------|---------------|----------|
| TC-CRUD-USR-001 | POS | P0 | Create valid user | `username`, `password`, `role_id`, `status`, `email`, `mobileno`, `institute_id[]` | `201` |
| TC-CRUD-USR-002 | NEG | P0 | Invalid email format | Bad email | `400` |
| TC-CRUD-USR-003 | NEG | P0 | Invalid mobile (not 10 digits) | `mobileno: "123"` | `400` |
| TC-CRUD-USR-004 | NEG | P0 | Duplicate username | Existing username | `409` |
| TC-CRUD-USR-005 | POS | P1 | Multipart image upload | `multipart/form-data` with `image` ≤ 2MB | `201` |
| TC-CRUD-USR-006 | NEG | P1 | Image > 2MB | Large file | `400` or rejection |
| TC-CRUD-USR-007 | NEG | P0 | Invalid `role_id` | Non-existent role | `400` |

#### `institute`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-CRUD-INS-001 | POS | P0 | Create `{ name, status }` | `201` |
| TC-CRUD-INS-002 | NEG | P0 | Duplicate name | `409` |

#### `role`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-CRUD-ROL-001 | POS | P0 | Create with permissions array | `201` |
| TC-CRUD-ROL-002 | NEG | P0 | Invalid permission ID in array | `400` |
| TC-CRUD-ROL-003 | POS | P1 | Update syncs rolefpermissions | `200` |

#### `sidebar`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-CRUD-SID-001 | POS | P0 | Valid `navigationtype`: group/route/flow | `201` |
| TC-CRUD-SID-002 | NEG | P0 | Invalid `navigationtype` | `400` |
| TC-CRUD-SID-003 | NEG | P1 | Duplicate name + parent_id | `409` |

#### `terminal`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-CRUD-TRM-001 | POS | P0 | Create terminal | `201`, ISS seeded |
| TC-CRUD-TRM-002 | NEG | P0 | Duplicate name per institute | `409` |

#### `transaction`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-CRUD-TXN-001 | POS | P1 | Create with status issue/return/renew/fail | `201` |
| TC-CRUD-TXN-002 | NEG | P1 | Invalid status enum | `400` |
| TC-CRUD-TXN-003 | NEG | P0 | RBAC uses Issue/Viewdashboard | Without permission `403` |

#### `businesssettings`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-CRUD-BS-001 | POS | P0 | Valid `data_type` enum | `201` |
| TC-CRUD-BS-002 | NEG | P0 | Invalid `data_type` | `400` |
| TC-CRUD-BS-003 | NEG | P1 | Value mismatch for data_type/options | `400` |

#### `flowconfig`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-CRUD-FC-001 | NEG | P1 | Invalid flow JSON in `value` | `400` (requires flowId, steps, transitions) |

---

## 9. Dropdown APIs

Base path: `/api/v1/dropdown`  
**Auth:** JWT + Feature `Permission`, `Viewfpermissions`

| TC ID | Type | Pri | Endpoint | Description | Expected |
|-------|------|-----|----------|-------------|----------|
| TC-DD-001 | POS | P0 | `GET /dropdown/institute` | List institutes | `200`, `[{ id, name }]` scoped to user |
| TC-DD-002 | POS | P0 | `GET /dropdown/roles` | List roles | `200`; superadmin role hidden for non-superadmin |
| TC-DD-003 | POS | P1 | `GET /dropdown/fpermissions` | Flat permissions | `200`, array |
| TC-DD-004 | POS | P1 | `GET /dropdown/bpermissions` | Business permissions | `200`, array |
| TC-DD-005 | NEG | P0 | Any dropdown without JWT | — | `401` |
| TC-DD-006 | NEG | P0 | Without Viewfpermissions | — | `403` |

---

## 10. Feature Permissions

### `GET /api/v1/fpermissions/nested`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-FP-001 | POS | P1 | Nested tree | `200`, `data` hierarchical, `count` |
| TC-FP-002 | NEG | P0 | No auth | `401` |
| TC-FP-003 | NEG | P0 | No permission | `403` |

---

## 11. Control Settings / Config

Base paths: `/api/v1/config/*` and `/api/v1/business/*` (mirrored)

**Auth:** JWT + control-settings RBAC per endpoint

### 11.1 GET endpoints (view)

| TC ID | Type | Pri | Endpoint | Query | Expected |
|-------|------|-----|----------|-------|----------|
| TC-CFG-001 | POS | P0 | `GET /config/business-settings` | `institute_id` or `institute_terminal_id` | `200`, settings data |
| TC-CFG-002 | POS | P0 | `GET /config/sidebar` | scope query | `200` |
| TC-CFG-003 | POS | P0 | `GET /config/screen` | scope query | `200` |
| TC-CFG-004 | POS | P0 | `GET /config/flow` | scope query | `200` |
| TC-CFG-005 | POS | P0 | `GET /config/settings` | scope query | `200` |
| TC-CFG-006 | POS | P1 | Legacy aliases | `GET /config/get_business_settings`, etc. | Same as canonical |
| TC-CFG-007 | POS | P1 | `GET /config/screenconfig` | pagination filters | `200` |
| TC-CFG-008 | POS | P1 | `GET /config/flowconfig` | — | `200` |
| TC-CFG-009 | POS | P1 | `GET /config/instituteerrormap` | — | `200` |
| TC-CFG-010 | POS | P1 | `GET /config/institutesidebarsettings` | — | `200` |
| TC-CFG-011 | NEG | P0 | Missing scope (`institute_id` / terminal) | — | `400` |
| TC-CFG-012 | NEG | P0 | No view permission | — | `403` |
| TC-CFG-013 | POS | P2 | `/business/*` mirror | Same as `/config/*` | Identical response |

### 11.2 PUT endpoints (edit)

| TC ID | Type | Pri | Endpoint | Body | Expected |
|-------|------|-----|----------|------|----------|
| TC-CFG-020 | POS | P0 | `PUT /config/business-settings/control` | Valid control payload | `200` |
| TC-CFG-021 | POS | P1 | `PUT /config/institutesidebarsettings` | Valid ISS payload | `200` |
| TC-CFG-022 | POS | P1 | `PUT /config/instituteerrormap` | Valid error map | `200` |
| TC-CFG-023 | POS | P1 | `PUT /config/screenconfig/:id` | `{ "value": "..." }` + scope query | `200` |
| TC-CFG-024 | POS | P1 | `PUT /config/flowconfig/:id` | `{ "value": "..." }` + scope query | `200` |
| TC-CFG-025 | NEG | P0 | No edit permission | — | `403` |
| TC-CFG-026 | NEG | P1 | Invalid config ID | — | `404` |

---

## 12. JSON Settings

Base path: `/api/v1/jsonsettings`  
**Auth:** JWT + Feature `Json Settings`

| TC ID | Type | Pri | Endpoint | Description | Expected |
|-------|------|-----|----------|-------------|----------|
| TC-JS-001 | POS | P1 | `GET /jsonsettings` | Paginated list | `200`, `count`, `data`, `page`, `pageSize` |
| TC-JS-002 | POS | P1 | `GET /jsonsettings/:id` | Single record | `200` |
| TC-JS-003 | POS | P1 | `PUT /jsonsettings/:id` | `{ "value": {...} }` | `200` |
| TC-JS-004 | NEG | P0 | Without Viewjsonsettings | — | `403` |
| TC-JS-005 | NEG | P0 | PUT without Updatejsonsettings | — | `403` |
| TC-JS-006 | NEG | P1 | Invalid ID | — | `404` |
| TC-JS-007 | BND | P2 | pageSize > 100 | — | Capped/rejected |

---

## 13. Runtime / Circulation (SIP & NCIP)

Base path: `/api/v1/runtime`

All circulation operations use the **same REST endpoints**. The backend routes to **SIP2 (TCP)** or **NCIP (HTTP/XML)** based on `businessinstitute.communicationType` for the resolved institute + terminal — not from the request body.

| Endpoint | Maps to LMS operation | SIP message | NCIP operation |
|----------|----------------------|-------------|----------------|
| `POST /bookdetails` | `bookDetails` | Item Info (`17`/`18`) | `LookupItem` |
| `POST /lookupuser` | `lookupUser` | Patron Info (`63`/`64`) | `LookupUser` |
| `POST /lookupitemtitle` | `lookupItem` | Item Info (`17`/`18`) | `LookupItem` |
| `POST /checkoutitem` | `checkout` | Checkout (`11`/`12`) | `CheckOutItem` |
| `POST /checkinitem` | `checkin` | Checkin (`09`/`10`) | `CheckInItem` |
| `POST /renewitem` | `renew` | Renew (`29`/`30`) | `RenewItem` |
| `GET\|POST /librarycollection` | Koha REST (not SIP/NCIP) | — | — |

### Permission matrix

| Endpoint | Feature | Business permission |
|----------|---------|---------------------|
| `POST /bookdetails` | Book Details | `Viewbookdetails` |
| All other runtime endpoints | Issue | `Viewdashboard` |

### Shared request fields

| Field | Aliases | Type | Notes |
|-------|---------|------|-------|
| Institute | `insid`, `institute_id` | number or institute **name** string | Required for lookup/checkout/checkin/renew; optional for bookdetails |
| Terminal | `terminalid`, `terminal_id`, `terminalAutoId`, `institute_terminal_id` | number | Optional; defaults to first active terminal |
| Patron | `uid`, `patronid` | string | `uid` for lookupuser; `patronid` for checkout/renew |
| Items | `itemid` | string[] | Non-empty array |
| Barcodes | `barcode` | string[] | Non-empty array (bookdetails only) |

### Institute resolution (`insid`)

| Input | Result |
|-------|--------|
| Positive integer (e.g. `1`) | Used as `institute_id` |
| Institute name (e.g. `"Main Library"`) | Resolved from `institute.name` where `status=true` |
| Invalid / unknown | `400` — `"insid is invalid"` |
| Missing on checkout/checkin/renew/lookup | Fails via invalid resolution |
| Omitted on bookdetails | Uses default LMS institute (first with `sipHost`, else first active) |

### Standard runtime success shapes

**lookupuser / checkout / checkin / renew** return flat JSON (not wrapped in `data`):
```json
{ "status": true, "message": "success", "patronid": "...", "data": [{ "itemid", "status", "title", "duedate", "remarks" }] }
```

**bookdetails / librarycollection** use `data` array/object at top level.

---

### 13.0 Architecture & Routing

| TC ID | Type | Pri | Description | Setup | Expected |
|-------|------|-----|-------------|-------|----------|
| TC-LMS-001 | POS | P0 | SIP terminal routes to SIP handler | `communicationType=SIP`, valid sipHost/port | SIP TCP messages sent; patron/item ops succeed |
| TC-LMS-002 | POS | P0 | NCIP terminal routes to NCIP handler | `communicationType=NCIP`, valid ncipHost | NCIP XML POST; LookupUser/Item succeed |
| TC-LMS-003 | NEG | P0 | Missing communicationType | No `businessinstitute` row for terminal | `400` — communicationType not set |
| TC-LMS-004 | NEG | P0 | Invalid communicationType | Value not SIP/NCIP | `400` — `Invalid communication type` |
| TC-LMS-005 | NEG | P0 | No active terminal | Institute has no terminal | `400` — `No active terminal found for this institute...` |
| TC-LMS-006 | NEG | P0 | SIP without host/port | SIP type but empty sipHost | `400` — `SIP LMS host/port configuration missing` |
| TC-LMS-007 | NEG | P0 | NCIP without endpoint | NCIP type but empty ncipHost | `400` — `NCIP endpoint missing` |
| TC-LMS-008 | NEG | P0 | NCIP settings not seeded | Fresh DB, no NCIP businesssettings | `400` — `NCIP settings missing in businesssettings` |
| TC-LMS-009 | NEG | P1 | LMS timeout | ACS/NCIP unreachable or slow | `502` — `LMS operation timeout` |
| TC-LMS-010 | NEG | P1 | SIP login failure | Wrong SIP credentials | `502` — `LMS communication failed` |
| TC-LMS-011 | NEG | P1 | SIP ACS offline | ACS returns offline status | `502` |
| TC-LMS-012 | SEC | P0 | Unauthorized institute | User not mapped to `insid` | `403` — `Unauthorized institute access` |

---

### 13.1 LMS Configuration Prerequisites

Configure via **CRUD** `businessinstitute` + `businesssettings` before runtime tests.

| Setting key | Protocol | Purpose |
|-------------|----------|---------|
| `communicationType` | Both | `SIP` or `NCIP` — routing switch |
| `sipHost`, `sipPort`, `sipUsername`, `sipPassword` | SIP | ACS connection |
| `sipTimeoutMs`, `sipRetryLimit`, `sipChecksumEnabled` | SIP | TCP behaviour |
| `ncipHost`, `ncipPort`, `ncipTimeoutMs` | NCIP | HTTP endpoint |
| NCIP message settings | NCIP | Per-operation XML template variables |

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-LMS-CFG-001 | POS | P0 | Override SIP port per terminal | Terminal-specific port used |
| TC-LMS-CFG-002 | POS | P1 | Explicit terminalid in request | Uses specified terminal, not default |
| TC-LMS-CFG-003 | POS | P1 | Default terminal when omitted | First active terminal by `id ASC` |
| TC-LMS-CFG-004 | NEG | P1 | terminalid from other institute | `400` or wrong config resolution |

---

### 13.2 Book Details — `POST /runtime/bookdetails`

**Purpose:** Fetch item metadata (title, circulation status, due date, fee, location) via SIP Item Info or NCIP LookupItem.

**Sample request:**
```json
{
  "barcode": ["123456789", "987654321"],
  "insid": 1,
  "terminalid": 1
}
```

**Success response (200):**
```json
{
  "status": true,
  "message": "Book details fetched successfully",
  "data": [{
    "barcode": "123456789",
    "title": "Introduction to Algorithms",
    "circulationStatus": "Available|Charged|...",
    "dueDate": "2026-06-15",
    "feeAmount": 0,
    "feeType": "",
    "mediaType": "Book",
    "owner": "",
    "currentLocation": "STACK-A",
    "permanentLocation": "STACK-A"
  }]
}
```

| TC ID | Type | Pri | Protocol | Description | Expected |
|-------|------|-----|----------|-------------|----------|
| TC-BD-001 | POS | P0 | SIP | Single valid barcode | `200`, full circulation fields from ACS |
| TC-BD-002 | POS | P0 | NCIP | Single valid barcode | `200`, title/agency from LookupItem |
| TC-BD-003 | POS | P0 | Both | Multiple barcodes (all valid) | `200`, `data` length = barcode count |
| TC-BD-004 | POS | P1 | SIP | Charged item with borrower in DB | `owner`/category populated via local `transaction` lookup |
| TC-BD-005 | POS | P1 | Both | Omit `insid` — default institute | `200` if default LMS institute configured |
| TC-BD-006 | POS | P1 | Both | `institute_id` alias instead of `insid` | `200` |
| TC-BD-007 | POS | P1 | Both | `insid` as institute name string | `200` |
| TC-BD-008 | NEG | P0 | Both | `barcode: []` | `400` — `barcode must be a non-empty array` |
| TC-BD-009 | NEG | P0 | Both | `barcode: ["", "  "]` (blanks only) | `400` — same message |
| TC-BD-010 | NEG | P0 | Both | Unknown barcode | `404` — `Barcode {barcode} not found` |
| TC-BD-011 | NEG | P0 | Both | Second barcode fails (multi) | **Entire request fails** — no partial data |
| TC-BD-012 | NEG | P0 | Both | Invalid `insid` | `400` — `insid is invalid` |
| TC-BD-013 | NEG | P0 | Both | No default institute configured | `400` — `LMS communication configuration missing` |
| TC-BD-014 | SEC | P0 | Both | Other institute `insid` (non-superadmin) | `403` |
| TC-BD-015 | NEG | P0 | — | No `Viewbookdetails` permission | `403` |
| TC-BD-016 | NEG | P1 | SIP | ACS timeout | `502` |
| TC-BD-017 | NEG | P1 | NCIP | Invalid NCIP XML response | `502` — `Invalid NCIP response XML` |

---

### 13.3 Lookup User — `POST /runtime/lookupuser`

**Purpose:** Patron lookup — SIP Patron Info (`63`/`64`) or NCIP `LookupUser`. Returns profile, fines, loaned and overdue items.

**Sample request:**
```json
{
  "uid": "PATRON001",
  "insid": 1,
  "terminalid": 1
}
```

**Success response (200) — valid patron:**
```json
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
```

**Invalid patron (200 with failure flag):**
```json
{ "status": false, "message": "Invalid cardnumber", "patronid": "", "loaneditems": [], "overdueitems": [] }
```

| TC ID | Type | Pri | Protocol | Description | Expected |
|-------|------|-----|----------|-------------|----------|
| TC-LU-001 | POS | P0 | SIP | Valid `uid` | `200`, `status:true`, loans with enriched titles |
| TC-LU-002 | POS | P0 | NCIP | Valid `uid` | `200`, loaned/overdue from XML |
| TC-LU-003 | POS | P1 | Both | `insid` as institute name | `200` |
| TC-LU-004 | POS | P1 | Both | Patron with zero loans | `200`, counts = `"0"`, empty arrays |
| TC-LU-005 | POS | P1 | Both | Patron with fines only | `fine` > 0, overdue items populated |
| TC-LU-006 | NEG | P0 | SIP | Invalid card number | `200`, `status:false`, `"Invalid cardnumber"` |
| TC-LU-007 | NEG | P0 | NCIP | Unknown user in NCIP response | `200`, `status:false`, `"Invalid cardnumber"` |
| TC-LU-008 | NEG | P0 | Both | Invalid `insid` | `400` — `insid is invalid` |
| TC-LU-009 | NEG | P0 | Both | Missing/empty `insid` | `400` |
| TC-LU-010 | SEC | P0 | Both | Unauthorized institute | `403` |
| TC-LU-011 | NEG | P0 | — | No JWT | `401` |
| TC-LU-012 | NEG | P0 | — | No Issue/Viewdashboard permission | `403` |
| TC-LU-013 | NEG | P1 | SIP | SIP patron info paging (many charged items) | `200`, all items returned |
| TC-LU-014 | NEG | P1 | NCIP | NCIP problem detail (non-user error) | `400`, problem detail message |
| TC-LU-015 | NEG | P1 | Both | LMS communication down | `502` |

---

### 13.4 Lookup Item Title — `POST /runtime/lookupitemtitle`

**Purpose:** Resolve item barcode → title (SIP Item Info / NCIP LookupItem).

**Sample request:**
```json
{ "itemid": ["BK001", "BK002"], "insid": 1, "terminalid": 1 }
```

**Success response (200):**
```json
{
  "status": true,
  "message": "success",
  "data": [
    { "itemid": "BK001", "title": "Database Systems" },
    { "itemid": "BK002", "title": "Item not found" }
  ]
}
```

| TC ID | Type | Pri | Protocol | Description | Expected |
|-------|------|-----|----------|-------------|----------|
| TC-LI-001 | POS | P0 | Both | All items found | `200`, all titles populated |
| TC-LI-002 | POS | P0 | Both | Mixed found/not found | `200`, missing → `"Item not found"` (no HTTP error) |
| TC-LI-003 | POS | P1 | Both | Single item in array | `200` |
| TC-LI-004 | NEG | P0 | Both | `itemid: []` | `400` — `itemid must be a non-empty array` |
| TC-LI-005 | NEG | P0 | Both | Missing `itemid` field | `400` |
| TC-LI-006 | NEG | P0 | Both | Invalid `insid` | `400` |
| TC-LI-007 | SEC | P0 | Both | Unauthorized institute | `403` |
| TC-LI-008 | NEG | P1 | NCIP | Item exists but no title in response | `200`, `"Item not found"` for that row |
| TC-LI-009 | NEG | P1 | Both | LMS 5xx on one item | Error propagates (not soft-failed) |

---

### 13.5 Checkout / Issue — `POST /runtime/checkoutitem`

**Purpose:** Issue item to patron — SIP Checkout (`11`/`12`) or NCIP `CheckOutItem`.

**Sample request:**
```json
{
  "patronid": "PATRON001",
  "itemid": ["BK001", "BK002"],
  "insid": 1,
  "terminalid": 1
}
```

**Success response (200):**
```json
{
  "status": true,
  "message": "success",
  "patronid": "PATRON001",
  "data": [
    { "itemid": "BK001", "status": "SUCCESS", "title": "Book A", "duedate": "2026-06-15" },
    { "itemid": "BK002", "status": "FAIL", "title": "", "remarks": "Item already charged" }
  ]
}
```

| TC ID | Type | Pri | Protocol | Description | Expected |
|-------|------|-----|----------|-------------|----------|
| TC-CO-001 | POS | P0 | SIP | Single item checkout success | `200`, `status:SUCCESS`, `duedate` ISO date |
| TC-CO-002 | POS | P0 | NCIP | Single item checkout success | `200`, `status:SUCCESS` |
| TC-CO-003 | POS | P0 | Both | Multi-item: all success | `200`, all `SUCCESS` |
| TC-CO-004 | POS | P1 | Both | Multi-item: partial failure | `200`, mixed SUCCESS/FAIL, `remarks` on FAIL |
| TC-CO-005 | POS | P1 | Both | With explicit `terminalid` | `200`, uses specified terminal config |
| TC-CO-006 | NEG | P0 | Both | Missing `patronid` | `400` — `patronid is mandatory and must be string` |
| TC-CO-007 | NEG | P0 | Both | `patronid` as number (not string) | `400` |
| TC-CO-008 | NEG | P0 | Both | `itemid: []` | `400` — `itemid must be a non-empty array` |
| TC-CO-009 | NEG | P0 | Both | Invalid `insid` | `400` |
| TC-CO-010 | SEC | P0 | Both | Unauthorized institute | `403` |
| TC-CO-011 | NEG | P1 | SIP | Blocked patron (SIP screen message) | `200`, FAIL row with ACS message in `remarks` |
| TC-CO-012 | NEG | P1 | NCIP | NCIP Problem on checkout | `200`, FAIL with problem detail in `remarks` |
| TC-CO-013 | NEG | P1 | Both | Item already on loan | `200`, FAIL per item |
| TC-CO-014 | NEG | P0 | — | No Issue permission | `403` |

---

### 13.6 Checkin / Return — `POST /runtime/checkinitem`

**Purpose:** Return item — SIP Checkin (`09`/`10`) or NCIP `CheckInItem`.

**Sample request:**
```json
{ "itemid": ["BK001"], "insid": 1, "terminalid": 1 }
```

**Success response (200):**
```json
{
  "status": true,
  "message": "success",
  "patronid": "",
  "data": [
    { "itemid": "BK001", "status": "SUCCESS", "title": "Book A", "fine": 0, "hold": false }
  ]
}
```

| TC ID | Type | Pri | Protocol | Description | Expected |
|-------|------|-----|----------|-------------|----------|
| TC-CI-001 | POS | P0 | SIP | Return charged item | `200`, `status:SUCCESS` |
| TC-CI-002 | POS | P0 | NCIP | Return charged item | `200`, `status:SUCCESS` |
| TC-CI-003 | POS | P1 | Both | Return with overdue fine | `200`, `fine` > 0 on SUCCESS row |
| TC-CI-004 | POS | P1 | Both | Multi-item partial fail | `200`, mixed SUCCESS/FAIL |
| TC-CI-005 | NEG | P0 | Both | `itemid: []` | `400` |
| TC-CI-006 | NEG | P0 | Both | Invalid `insid` | `400` |
| TC-CI-007 | SEC | P0 | Both | Unauthorized institute | `403` |
| TC-CI-008 | NEG | P1 | SIP | Item not charged (checkin fail) | `200`, FAIL + `remarks` |
| TC-CI-009 | NEG | P1 | NCIP | NCIP checkin problem | `200`, FAIL + problem detail |
| TC-CI-010 | NEG | P0 | — | No Issue permission | `403` |

---

### 13.7 Renew — `POST /runtime/renewitem`

**Purpose:** Renew loan — SIP Renew (`29`/`30`) or NCIP `RenewItem`.

**Sample request:**
```json
{ "patronid": "PATRON001", "itemid": ["BK001"], "insid": 1, "terminalid": 1 }
```

**Success response (200):**
```json
{
  "status": true,
  "message": "success",
  "patronid": "PATRON001",
  "name": "",
  "data": [{ "itemid": "BK001", "status": "SUCCESS", "title": "Book A", "duedate": "2026-07-15" }]
}
```

| TC ID | Type | Pri | Protocol | Description | Expected |
|-------|------|-----|----------|-------------|----------|
| TC-RN-001 | POS | P0 | SIP | Renew valid loan | `200`, new `duedate` |
| TC-RN-002 | POS | P0 | NCIP | Renew valid loan | `200`, new `duedate` |
| TC-RN-003 | POS | P1 | Both | Multi-item renew | `200`, per-item status |
| TC-RN-004 | NEG | P0 | Both | Missing `patronid` | `400` |
| TC-RN-005 | NEG | P0 | Both | `itemid: []` | `400` |
| TC-RN-006 | NEG | P1 | SIP | Renew limit exceeded | `200`, FAIL + screen message |
| TC-RN-007 | NEG | P1 | NCIP | Renew blocked (NCIP problem) | `200`, FAIL + remarks |
| TC-RN-008 | NEG | P1 | Both | Item not on loan to patron | `200`, FAIL |
| TC-RN-009 | SEC | P0 | Both | Unauthorized institute | `403` |

---

### 13.8 Library Collection — `GET|POST /runtime/librarycollection`

**Purpose:** Koha library-wide collection stats (total books, category breakdown). **Not** SIP/NCIP — calls Koha `GET /api/librarycollection.php`.

**Sample:** `GET /api/v1/runtime/librarycollection` or `POST` with optional `{ "insid": 1 }`

**Success response (200):**
```json
{
  "status": true,
  "message": "Library collection fetched successfully",
  "data": {
    "totalBooks": 821,
    "categories": [
      { "label": "Books", "count": 816 },
      { "label": "Reference", "count": 5 }
    ]
  }
}
```

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-LC-001 | POS | P0 | GET without insid | `200`, `totalBooks`, `categories[]` |
| TC-LC-002 | POS | P0 | POST with body | Same as GET |
| TC-LC-003 | POS | P1 | GET with `?insid=1` (access check only) | `200` — insid not sent to Koha |
| TC-LC-004 | POS | P1 | `institute_id` alias | `200` |
| TC-LC-005 | NEG | P0 | `KOHA_TRANSACTION_API_BASE_URL` not set | `503` — Koha API not configured |
| TC-LC-006 | NEG | P1 | Koha returns `issuccess: false` | `502` — Koha error message |
| TC-LC-007 | NEG | P1 | Koha unreachable | `502` — `Unable to reach Koha API` |
| TC-LC-008 | NEG | P1 | Koha timeout | `504` — `Koha API request timed out` |
| TC-LC-009 | NEG | P1 | Invalid Koha response shape | `502` — `Invalid library collection response from Koha` |
| TC-LC-010 | SEC | P1 | Unauthorized `insid` | `403` |
| TC-LC-011 | NEG | P0 | No JWT | `401` |
| TC-LC-012 | NEG | P0 | No Issue/Viewdashboard permission | `403` |

---

### 13.9 Transaction Audit Log Verification

After checkout, checkin, or renew, verify rows in `transaction` table (or `GET /crud/transaction`).

| TC ID | Type | Pri | Operation | Verify |
|-------|------|-----|-----------|--------|
| TC-TXN-001 | POS | P0 | checkoutitem success | Row: `type=issue`, `status=issue`, `bookid`, `cardid=patronid`, `duedate` |
| TC-TXN-002 | POS | P0 | checkoutitem fail | Row: `type=issue`, `status=fail`, `remarks` populated |
| TC-TXN-003 | POS | P0 | checkinitem success | Row: `type=return`, `status=return` |
| TC-TXN-004 | POS | P0 | renewitem success | Row: `type=renew`, `status=renew` |
| TC-TXN-005 | POS | P1 | Multi-item checkout | One row per `itemid` |
| TC-TXN-006 | POS | P1 | With terminalid | `terminal_id` set on row |
| TC-TXN-007 | POS | P1 | bookdetails borrower lookup | Prior issue row enables `borrowerCardId` resolution |

---

## 14. Dashboard

Base path: `/api/v1/dashboard`  
**Auth:** JWT + Feature `Dashboard`, `Viewdashboard`

**Common query params:** `institute_id` or `insid` (required), optional `terminal_id`, date range fields

| TC ID | Type | Pri | Endpoint | Description | Expected |
|-------|------|-----|----------|-------------|----------|
| TC-DSH-001 | POS | P0 | `GET /dashboard` | Overview stats | `200`, chart/stat data |
| TC-DSH-002 | POS | P1 | `GET /dashboard/summary` | Summary | `200` |
| TC-DSH-003 | POS | P1 | `GET /dashboard/total-transactions` | Totals | `200` |
| TC-DSH-004 | POS | P1 | `GET /dashboard/peak-activity` | Peak hours | `200` |
| TC-DSH-005 | POS | P1 | `GET /dashboard/recent-issues` | Recent issues | `200`, max 50 items |
| TC-DSH-006 | NEG | P0 | Missing institute_id | — | `400` |
| TC-DSH-007 | NEG | P0 | No Viewdashboard | — | `403` |
| TC-DSH-008 | BND | P2 | `limit=0` on recent-issues | — | `400` |
| TC-DSH-009 | BND | P2 | `limit=51` on recent-issues | — | `400` |
| TC-DSH-010 | SEC | P1 | Other institute | — | `403` |

---

## 15. Reports

Base path: `/api/v1/reports`  
**Auth:** JWT + Feature `Reports`, permission `Report`

| TC ID | Type | Pri | Endpoint | Description | Expected |
|-------|------|-----|----------|-------------|----------|
| TC-RPT-001 | POS | P0 | `GET /reportslist` | All reports (root router) | `200`, active + inactive |
| TC-RPT-002 | POS | P0 | `GET /reports` | Active sidebar reports | `200` |
| TC-RPT-003 | POS | P0 | `GET /reports/:id` | Report metadata | `200` |
| TC-RPT-004 | POS | P1 | `GET /reports/:id?includeQuery=true` | Includes query_text | `200` with SQL |
| TC-RPT-005 | POS | P1 | `GET /reports/:id/filters/:filterId/options` | Filter options | `200` |
| TC-RPT-006 | POS | P1 | `POST /reports` | Create report | `201` |
| TC-RPT-007 | POS | P1 | `PUT /reports/:id` | Update report | `200` |
| TC-RPT-008 | POS | P1 | `DELETE /reports/:id` | Delete report | `200` |
| TC-RPT-009 | POS | P0 | `POST /reports/:id/execute` | Run report | `200`, paginated rows |
| TC-RPT-010 | POS | P0 | `POST /reports/:id/export` | Export PDF | Binary PDF, `Content-Disposition` |
| TC-RPT-011 | POS | P0 | `POST /reports/:id/export` | Export Excel | Binary xlsx |

### 15.1 Create report validation

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-RPT-020 | NEG | P0 | Missing report_code | `400` |
| TC-RPT-021 | NEG | P0 | query_text < 10 chars | `400` |
| TC-RPT-022 | NEG | P1 | Invalid filter_type | Must be date/date_range/text/dropdown/number/checkbox | `400` |
| TC-RPT-023 | POS | P1 | With filters array | Valid filters | `201` |

### 15.2 Execute report

| TC ID | Type | Pri | Description | Body | Expected |
|-------|------|-----|-------------|------|----------|
| TC-RPT-030 | POS | P0 | Execute with filters | `{ "filters": { "fromDate": "2026-01-01" }, "pagination": { "page": 1, "pageSize": 50 } }` | `200` |
| TC-RPT-031 | POS | P1 | Root-level filters merged | `{ "fromDate": "...", "pagination": {...} }` | `200` |
| TC-RPT-032 | BND | P1 | pageSize > 500 | — | `400` |
| TC-RPT-033 | NEG | P1 | Invalid sort direction | — | `400` |
| TC-RPT-034 | SEC | P0 | SQL injection in filter | Sanitized/blocked | Safe execution or error |

### 15.3 Export report

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-RPT-040 | NEG | P0 | Missing format | `400` |
| TC-RPT-041 | NEG | P0 | Invalid format | Only pdf/excel | `400` |
| TC-RPT-042 | NEG | P1 | Report with allow_pdf=false | — | `403` or error |

---

## 16. Fine Payments & Razorpay (Koha)

**No JWT** on these endpoints (public / kiosk integration).

**Flow:** Koha fine lookup → validate payment plan → Razorpay QR → poll status / webhook → update Koha fines.

### 16.1 `POST /api/v1/fines` — Koha Fine Lookup

**Purpose:** Fetch patron overdue fines from Koha for the fine-payment UI.

**Sample request:**
```json
{ "patronid": "K00001" }
```

**Success response (200):**
```json
{
  "success": true,
  "data": {
    "user": { "patronid": "K00001", "fine": "50" },
    "loaned_items": [{ "itemid": "BK001", "title": "Book A", "date_due": "2026-05-01", "fine": 0 }],
    "overdue_items": [{ "itemid": "BK002", "title": "Book B", "date_due": "2026-04-01", "fine": 25 }],
    "total_outstanding": 25
  }
}
```

| TC ID | Type | Pri | Description | Body | Expected |
|-------|------|-----|-------------|------|----------|
| TC-FIN-001 | POS | P0 | Valid patron with overdue fines | `{ "patronid": "K00001" }` | `200`, `success:true`, `overdue_items[]`, `total_outstanding` > 0 |
| TC-FIN-002 | POS | P1 | Patron with no overdue fines | Valid patron, zero fines | `200`, `overdue_items:[]`, `total_outstanding: 0` |
| TC-FIN-003 | POS | P1 | Patron with loaned items only | — | `200`, `loaned_items` populated, `overdue_items` empty |
| TC-FIN-004 | POS | P1 | Fine amounts as decimals | Koha returns float fines | Normalized to 2 decimal places |
| TC-FIN-005 | NEG | P0 | Missing patronid | `{}` | Koha error or empty patron |
| TC-FIN-006 | NEG | P0 | Empty patronid string | `{ "patronid": "" }` | Error / empty response |
| TC-FIN-007 | NEG | P1 | Unknown patron in Koha | — | Koha error per integration |
| TC-FIN-008 | NEG | P1 | Koha API down | — | `502` / connection error |
| TC-FIN-009 | NEG | P1 | Whitespace patronid | `{ "patronid": "  K00001  " }` | Trimmed and processed |

---

### 16.2 `POST /api/v1/fine-payments/create-qr` — Create Razorpay QR

**Purpose:** Validate payment against Koha, create Razorpay QR code, persist `FinePayment` record.

**Sample request:**
```json
{
  "patronid": "K00001",
  "pay_amount": 50.00,
  "items": [
    { "itemid": "BK002", "amount": 25.00 },
    { "itemid": "BK003", "amount": 25.00 }
  ]
}
```

**Success response (200):**
```json
{
  "success": true,
  "patronid": "K00001",
  "pay_amount": 50,
  "total_amount": 50,
  "items": [{ "itemid": "BK002", "amount": 25 }],
  "allocated_items": [{ "itemid": "BK002", "amount": 25 }],
  "qr_code_id": "qr_xxx",
  "payment_link_id": "qr_xxx",
  "qr_image_url": "https://...",
  "qr_image": "data:image/png;base64,..."
}
```

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-FIN-010 | POS | P0 | Valid full payment (all overdue items) | `200`, QR created, DB row `status=PENDING` |
| TC-FIN-011 | POS | P1 | Partial payment (subset of items) | `200`, amounts ≤ Koha pending per item |
| TC-FIN-012 | POS | P1 | Single item payment | `200` |
| TC-FIN-013 | NEG | P0 | Missing `patronid` | `400` — `patronid is required` |
| TC-FIN-014 | NEG | P0 | Empty `items` array | `400` — `items is required and must be a non-empty array` |
| TC-FIN-015 | NEG | P0 | Missing `itemid` in item row | `400` — `Each item must have a valid itemid` |
| TC-FIN-016 | NEG | P0 | Amount ≤ 0 | `400` — `Amount must be greater than 0 for item {itemid}` |
| TC-FIN-017 | NEG | P0 | Duplicate `itemid` in items | `400` — `Duplicate itemid: {itemid}` |
| TC-FIN-018 | NEG | P0 | `pay_amount` ≠ sum of item amounts | `400` — `pay_amount must match the sum of item amounts` |
| TC-FIN-019 | NEG | P0 | Invalid `pay_amount` (zero/negative) | `400` — `Invalid pay_amount` |
| TC-FIN-020 | NEG | P0 | `pay_amount` > total outstanding | `400` — `Amount exceeds pending fine` |
| TC-FIN-021 | NEG | P0 | Item not in Koha overdue list | `400` — `Invalid itemid: {itemid}` |
| TC-FIN-022 | NEG | P0 | Amount > pending fine for item | `400` — `Amount for item {id} exceeds pending fine of {amount}` |
| TC-FIN-023 | NEG | P0 | No pending fines for patron | `400` — `No pending fine amount` |
| TC-FIN-024 | NEG | P1 | Item with zero pending fine | `400` — `Invalid itemid: {id} (no pending fine on this item)` |
| TC-FIN-025 | NEG | P1 | Razorpay API failure | `502` or Razorpay error |
| TC-FIN-026 | POS | P1 | QR image as base64 data URL | `qr_image` starts with `data:image` |

---

### 16.3 `GET /api/v1/fine-payments/status/:paymentLinkId`

**Purpose:** Poll payment status; on paid, update Koha fines and mark transaction SUCCESS.

**Sample:** `GET /api/v1/fine-payments/status/qr_xxxxxxxx`

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-FIN-030 | POS | P0 | Payment still pending | `200`, `status: "PENDING"`, `razorpay` block with QR details |
| TC-FIN-031 | POS | P0 | Payment captured (poll triggers completion) | `200`, `status: "SUCCESS"`, `allocated_items`, Koha updated |
| TC-FIN-032 | POS | P0 | Already completed (idempotent poll) | `200`, `status: "SUCCESS"` without double Koha update |
| TC-FIN-033 | NEG | P0 | Empty paymentLinkId | `400` — `payment reference id is required` |
| TC-FIN-034 | NEG | P0 | Unknown paymentLinkId | `404` — `Payment transaction not found` |
| TC-FIN-035 | NEG | P1 | Razorpay QR amount mismatch | `502` — `Razorpay QR amount does not match payment plan total` |
| TC-FIN-036 | NEG | P1 | Partial payment received | `402` — `Payment amount received is less than requested total` |
| TC-FIN-037 | POS | P1 | Pending response includes Razorpay metadata | `razorpay.qr_status`, `payments_count`, etc. |

---

### 16.4 `POST /api/v1/razorpay/webhook`

**Purpose:** Razorpay server-to-server notification. Requires valid `x-razorpay-signature` over **raw body**.

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-FIN-040 | POS | P0 | `qr_code.credited` event, valid signature | `200`, `{ success: true }`, Koha updated |
| TC-FIN-041 | POS | P0 | `payment.captured` event | `200`, payment completed |
| TC-FIN-042 | POS | P1 | Duplicate webhook (already SUCCESS) | `200`, `{ duplicate: true }`, no double Koha update |
| TC-FIN-043 | POS | P1 | Unknown event type | `200`, `{ ignored: true }` |
| TC-FIN-044 | POS | P1 | Event without qr_code_id | `200`, `{ ignored: true }` |
| TC-FIN-045 | POS | P1 | QR not yet paid | `200`, `{ pending: true }` |
| TC-FIN-046 | POS | P1 | Unknown qr_code_id in DB | `200`, `{ ignored: true }` |
| TC-FIN-047 | NEG | P0 | Invalid signature | `400`, body: `Invalid signature` |
| TC-FIN-048 | NEG | P0 | Missing `x-razorpay-signature` header | `400` |
| TC-FIN-049 | SEC | P0 | Tampered payload with valid-looking signature | `400` |

---

### 16.5 End-to-End Fine Payment Flow

| TC ID | Type | Pri | Steps | Expected |
|-------|------|-----|-------|----------|
| TC-FIN-E2E-001 | POS | P0 | fines → create-qr → pay via Razorpay test → status poll | Full flow SUCCESS, Koha fines cleared |
| TC-FIN-E2E-002 | POS | P1 | fines → create-qr → webhook instead of poll | Same SUCCESS via webhook |
| TC-FIN-E2E-003 | POS | P1 | Partial payment of 1 of 2 overdue items | Only paid item cleared in Koha |

---

## 17. RFID Tagging

Base path: `/api/v1/tagging`  
**Auth:** JWT + Feature `Tagging`

| Endpoint | Permission |
|----------|------------|
| `POST /tagging/write` | `Writetagging` |
| `GET /tagging/list` | `Viewtagging` |
| `GET /tagging/report` | `Viewtagging` |

### 17.1 `POST /tagging/write` — Create or Update Tag Mapping

**Purpose:** Map RFID `uid` to `tagnumber` per institute+terminal. Upserts by `(institute_id, uid)`.

**Sample request:**
```json
{
  "institute_id": 1,
  "terminal_id": 1,
  "uid": "E00401500A1B2C3D",
  "tagnumber": "TAG-00042"
}
```

**Success response (200):**
```json
{
  "status": true,
  "message": "Tagging record created",
  "data": {
    "action": "created",
    "item": {
      "id": 1,
      "institute_id": 1,
      "institute_name": "Main Library",
      "terminal_id": 1,
      "terminal_name": "Terminal-1",
      "uid": "E00401500A1B2C3D",
      "tagnumber": "TAG-00042",
      "createdat": "...",
      "lastmodifiedat": "..."
    }
  }
}
```

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-TAG-001 | POS | P0 | Create new tagging record | `200`, `action: "created"`, `message: "Tagging record created"` |
| TC-TAG-002 | POS | P0 | Update existing uid (same institute) | `200`, `action: "updated"`, `tagnumber` changed |
| TC-TAG-003 | POS | P1 | Use `insid` instead of `institute_id` | `200` |
| TC-TAG-004 | POS | P1 | `insid` as institute name string | `200` |
| TC-TAG-005 | POS | P1 | Update changes `terminal_id` | `200`, terminal updated on existing uid |
| TC-TAG-006 | NEG | P0 | Missing both `institute_id` and `insid` | `400` — validation: must contain one |
| TC-TAG-007 | NEG | P0 | Missing `terminal_id` | `400` |
| TC-TAG-008 | NEG | P0 | Missing `uid` | `400` |
| TC-TAG-009 | NEG | P0 | Missing `tagnumber` | `400` |
| TC-TAG-010 | NEG | P0 | `terminal_id` from other institute | `400` — `terminal_id is invalid for this institute` |
| TC-TAG-011 | NEG | P0 | Inactive terminal | `400` |
| TC-TAG-012 | SEC | P0 | Unauthorized institute | `403` |
| TC-TAG-013 | NEG | P0 | Without `Writetagging` permission | `403` |
| TC-TAG-014 | NEG | P0 | No JWT | `401` |
| TC-TAG-015 | BND | P2 | `uid` max 150 chars | `400` if exceeded |
| TC-TAG-016 | BND | P2 | `tagnumber` max 150 chars | `400` if exceeded |
| TC-TAG-017 | BND | P2 | Empty `uid` after trim | `400` |

---

### 17.2 `GET /tagging/list` — Paginated Tag List

**Sample:** `GET /api/v1/tagging/list?institute_id=1&page=1&pageSize=50&sortBy=lastmodifiedat&sortDirection=desc`

**Success response (200):**
```json
{
  "status": true,
  "message": "Tagging list retrieved successfully",
  "data": {
    "items": [{ "id", "institute_name", "terminal_name", "uid", "tagnumber", "createdat", "lastmodifiedat" }],
    "pagination": { "page": 1, "pageSize": 50, "totalRows": 10, "totalPages": 1 }
  }
}
```

| TC ID | Type | Pri | Description | Query | Expected |
|-------|------|-----|-------------|-------|----------|
| TC-TAG-020 | POS | P0 | List all tags for institute | `institute_id=1` | `200`, `items[]`, pagination |
| TC-TAG-021 | POS | P1 | Filter by `terminal_id` | `terminal_id=1` | `200`, filtered items |
| TC-TAG-022 | POS | P1 | Filter by `uid` (partial match) | `uid=E004` | `200`, LIKE match |
| TC-TAG-023 | POS | P1 | Filter by `tagnumber` (partial match) | `tagnumber=TAG` | `200` |
| TC-TAG-024 | POS | P1 | Sort by `createdat` asc | `sortBy=createdat&sortDirection=asc` | `200`, ordered |
| TC-TAG-025 | POS | P1 | Default sort | omit sortBy | `lastmodifiedat desc` |
| TC-TAG-026 | NEG | P0 | Missing institute scope | no insid/institute_id | `400` |
| TC-TAG-027 | NEG | P0 | Without Viewtagging | — | `403` |
| TC-TAG-028 | BND | P2 | `pageSize=201` | — | `400` (max 200) |
| TC-TAG-029 | BND | P2 | `page=0` | — | `400` (min 1) |
| TC-TAG-030 | BND | P2 | Invalid `sortBy` | `sortBy=invalid` | Falls back to `lastmodifiedat` |
| TC-TAG-031 | SEC | P0 | Other institute | — | `403` |
| TC-TAG-032 | POS | P2 | Empty result set | filters with no match | `200`, `items:[]`, `totalRows:0` |

---

### 17.3 `GET /tagging/report` — Tagging Report with Date Range

**Sample:** `GET /api/v1/tagging/report?institute_id=1&fromDate=2026-01-01&toDate=2026-05-26&search=TAG`

**Success response (200):**
```json
{
  "status": true,
  "message": "Tagging report retrieved successfully",
  "data": {
    "filters": { "instituteId": 1, "fromDate": "...", "toDate": "...", "search": "TAG" },
    "columns": [{ "key": "id", "label": "ID" }, ...],
    "rows": [...],
    "pagination": { "page": 1, "pageSize": 50, "totalRows": 5, "totalPages": 1 }
  }
}
```

| TC ID | Type | Pri | Description | Expected |
|-------|------|-----|-------------|----------|
| TC-TAG-040 | POS | P0 | Report with date range | `200`, `filters`, `columns`, `rows` |
| TC-TAG-041 | POS | P1 | `search` matches uid or tagnumber | `200`, filtered rows |
| TC-TAG-042 | POS | P1 | `fromDate` only | `200`, records from date onward |
| TC-TAG-043 | POS | P1 | `toDate` only | `200`, records up to date |
| TC-TAG-044 | NEG | P1 | `fromDate` > `toDate` | `400` — `fromDate must be before or equal to toDate` |
| TC-TAG-045 | NEG | P0 | Missing institute | `400` |
| TC-TAG-046 | NEG | P0 | Without Viewtagging | `403` |
| TC-TAG-047 | POS | P1 | Combined filters (terminal + uid + dates) | `200` |
| TC-TAG-048 | BND | P2 | `search` max 200 chars | Validated |

---

## 18. UID Patron Lookup

### `GET /api/v1/uid/:uid`

**Purpose:** Validate patron UID (RFID card) against LMS/tagging context before circulation.

**Auth:** JWT + Feature `Tagging`, permission `Viewtagging`

**Sample:** `GET /api/v1/uid/E00401500A1B2C3D?institute_id=1`

| TC ID | Type | Pri | Description | Query / Params | Expected |
|-------|------|-----|-------------|----------------|----------|
| TC-UID-001 | POS | P0 | Valid UID lookup | `?institute_id=1` | `200`, `message: "Patron validated successfully"`, patron data in `data` |
| TC-UID-002 | POS | P1 | Use `insid` alias | `?insid=1` | `200` |
| TC-UID-003 | POS | P1 | `insid` as institute name | `?insid=Main Library` | `200` |
| TC-UID-004 | NEG | P0 | Missing `institute_id` and `insid` | — | `400` |
| TC-UID-005 | NEG | P0 | Empty `:uid` param | `/uid/` or whitespace | `400` |
| TC-UID-006 | NEG | P1 | Unknown UID | valid format, not in LMS | `404` or business error |
| TC-UID-007 | NEG | P0 | No JWT | — | `401` |
| TC-UID-008 | NEG | P0 | Without Viewtagging | — | `403` |
| TC-UID-009 | SEC | P0 | Unauthorized institute | — | `403` |
| TC-UID-010 | BND | P2 | UID > 150 chars | — | `400` |

---

## 19. Test Data Matrix

| Entity | Sample value | Used in |
|--------|--------------|---------|
| Institute ID | `1` | Runtime, dashboard, config, tagging |
| Institute name | `"Main Library"` | `insid` as string |
| Terminal ID (SIP) | `1` | `communicationType=SIP` |
| Terminal ID (NCIP) | `2` | `communicationType=NCIP` |
| Patron UID | `PATRON001` | lookupuser |
| Patron ID | `K00001` | checkout, renew, fines |
| Barcode / Item ID | `123456789` / `BK001` | bookdetails, checkout, checkin |
| RFID UID | `E00401500A1B2C3D` | tagging write, uid lookup |
| Tag number | `TAG-00042` | tagging write |
| Razorpay QR ID | `qr_xxxxxxxx` | fine payment status |
| Report ID | `1` | reports execute/export |
| Access Token | From TC-AUTH-001 | All protected APIs |
| Refresh Token | From TC-AUTH-001 | TC-AUTH-020, logout |

### SIP test environment

| Setting | Example |
|---------|---------|
| `communicationType` | `SIP` |
| `sipHost` | `192.168.1.100` |
| `sipPort` | `6001` |
| `sipUsername` / `sipPassword` | Per ACS config |
| `sipTimeoutMs` | `3000` |

### NCIP test environment

| Setting | Example |
|---------|---------|
| `communicationType` | `NCIP` |
| `ncipHost` | `http://koha-server:8080/ncip` |
| `ncipTimeoutMs` | `10000` |
| NCIP templates | Seeded via `defaultNcipMessageSettings` |

---

## 20. Traceability & Automation Notes

### Existing automated tests (reference)

| Area | Test file |
|------|-----------|
| Auth | `src/tests/integration/auth.routes.test.js` |
| Health | `src/tests/integration/health.test.js` |
| Tagging validator | `src/tests/unit/tagging-validator.test.js` |
| Payment plan | `src/tests/unit/payment-plan.test.js` |
| Fine payment allocation | `src/tests/unit/fine-payment-allocation.test.js` |
| Fine details normalizer | `src/tests/unit/fine-details-normalizer.test.js` |
| Users validation | `src/tests/unit/users.validation.test.js` |
| Dashboard date range | `src/tests/unit/dashboard.date-range.test.js` |
| SIP patron lookup | `src/tests/unit/sip.patron-lookup.test.js` |
| NCIP lookup user | `src/tests/unit/ncip-lookup-user.test.js` |
| NCIP lookup item | `src/tests/unit/ncip-lookup-item.test.js` |
| Book details | `src/tests/unit/book-details.test.js` |
| Library collection | `src/tests/unit/library-collection-normalizer.test.js` |
| LMS communication settings | `src/tests/unit/lms-communication-settings.test.js` |
| UID patron | `src/tests/unit/uid-patron.test.js` |

### Suggested Postman structure

```
ICS Backend/
├── 00 - Health
├── 01 - Auth
├── 02 - CRUD (per table folder)
├── 03 - Dropdown & Permissions
├── 04 - Config / Business
├── 05 - Runtime - SIP
│   ├── Book Details
│   ├── Lookup User
│   ├── Lookup Item Title
│   ├── Checkout (Issue)
│   ├── Checkin (Return)
│   ├── Renew
│   └── Library Collection
├── 06 - Runtime - NCIP
│   └── (same subfolders as SIP)
├── 07 - Dashboard
├── 08 - Reports
├── 09 - Fines & Payments (Koha + Razorpay)
├── 10 - Tagging & UID
└── Environments/
    ├── Local-SIP (baseUrl, accessToken, instituteId, terminalIdSIP)
    ├── Local-NCIP (terminalIdNCIP)
    └── Local-Fines (patronid, qr_code_id)
```

**Reference collection:** `docs/postman/NCIP_Runtime.postman_collection.json`

### Test case count summary (this document)

| Module | Test cases (approx.) |
|--------|----------------------|
| Global | 10 |
| Health | 2 |
| Auth | 25+ |
| CRUD (common + table-specific) | 50+ |
| Config / Dropdown / JSON | 40+ |
| **Runtime / SIP / NCIP** | **120+** |
| Dashboard | 10 |
| Reports | 25+ |
| **Fines & Razorpay** | **40+** |
| **Tagging & UID** | **45+** |
| **Total** | **~370+** |

---

## Appendix A — CRUD Permission Map (RBAC Reference)

| Table | Feature (typical) | GET | POST | PUT | DELETE |
|-------|-------------------|-----|------|-----|--------|
| users | Users | Viewusers | Createusers | Updateusers | Deleteusers |
| institute | Institutes | Viewinstitutes | Createinstitutes | Editinstitutes | Deleteinstitutes |
| role | Role | Viewrole | Createrole | Updaterole | Deleterole |
| sidebar | Sidebar | Viewsidebar | Createsidebar | Editsidebar | Deletesidebar |
| fpermissions | Permission | Viewfpermissions | Createfpermissions | Editfpermissions | Deletefpermissions |
| bpermissions | Bpermission | Viewbpermissions | Createbpermissions | Editbpermissions | Deletebpermissions |
| businesssettings | Business Settings | View | Create | Edit | Delete |
| terminal | Terminal | View | Create | Edit | Delete |
| transaction | Issue | Viewdashboard | Viewdashboard | Viewdashboard | Viewdashboard |

> Exact permission string names match `bpermissions.name` in the database.

---

## Appendix B — Sample Request Bodies

### Login
```json
{
  "username": "superadmin",
  "password": "your_password"
}
```

### Lookup User (SIP / NCIP)
```json
{
  "uid": "PATRON001",
  "insid": 1,
  "terminalid": 1
}
```

### Book Details
```json
{
  "barcode": ["123456789"],
  "insid": 1,
  "terminalid": 1
}
```

### Checkout (Issue)
```json
{
  "patronid": "K00001",
  "itemid": ["BK001", "BK002"],
  "insid": 1,
  "terminalid": 1
}
```

### Checkin (Return)
```json
{
  "itemid": ["BK001"],
  "insid": 1,
  "terminalid": 1
}
```

### Renew
```json
{
  "patronid": "K00001",
  "itemid": ["BK001"],
  "insid": 1,
  "terminalid": 1
}
```

### Tagging Write
```json
{
  "institute_id": 1,
  "terminal_id": 1,
  "uid": "E00401500A1B2C3D",
  "tagnumber": "TAG-00042"
}
```

### Create Report
```json
{
  "report_code": "DAILY_ISSUES",
  "report_name": "Daily Issues Report",
  "sidebar_name": "Daily Issues",
  "query_text": "SELECT * FROM transaction WHERE createdat >= :fromDate",
  "is_active": true,
  "allow_pdf": true,
  "allow_excel": true,
  "filters": [
    {
      "label_name": "From Date",
      "placeholder_name": "fromDate",
      "filter_type": "date",
      "is_required": true
    }
  ]
}
```

### Create Payment QR
```json
{
  "patronid": "K00001",
  "pay_amount": 50.00,
  "items": [
    { "itemid": "ITEM001", "amount": 30.00 },
    { "itemid": "ITEM002", "amount": 20.00 }
  ]
}
```

---

## Appendix C — SIP vs NCIP Protocol Matrix

Use this matrix when running the **same TC ID** against both protocol environments.

| API endpoint | SIP implementation | NCIP implementation | Key response differences |
|--------------|-------------------|---------------------|--------------------------|
| `POST /bookdetails` | Item Info `17`→`18` | `LookupItem` XML | SIP: full circulation status; NCIP: simplified Available status |
| `POST /lookupuser` | Patron Info `63`→`64` + item enrichment | `LookupUser` XML | Both return `Invalid cardnumber` for bad patron |
| `POST /lookupitemtitle` | Item Info per barcode | `LookupItem` per item | Both soft-fail to `"Item not found"` |
| `POST /checkoutitem` | Checkout `11`→`12` | `CheckOutItem` | FAIL `remarks`: SIP screen message vs NCIP Problem detail |
| `POST /checkinitem` | Checkin `09`→`10` | `CheckInItem` | NCIP may include `fine`/`hold` on success row |
| `POST /renewitem` | Renew `29`→`30` | `RenewItem` | Same partial-failure pattern |
| `GET /librarycollection` | Koha REST (not protocol-specific) | Same | No SIP/NCIP difference |

### Invalid patron — expected for both protocols

```
HTTP 200
{ "status": false, "message": "Invalid cardnumber" }
```

### Partial checkout — expected for both protocols

```
HTTP 200
{ "status": true, "data": [
  { "itemid": "BK001", "status": "SUCCESS", "duedate": "2026-06-15" },
  { "itemid": "BK002", "status": "FAIL", "remarks": "<protocol-specific reason>" }
]}
```

---

*End of document*
