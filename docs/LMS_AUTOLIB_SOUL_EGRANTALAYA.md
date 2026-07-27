# LMS Integration Guide — AUTOLIB, SOUL & EGRANTALAYA

> **Status:** Implemented in this codebase (handlers + settings + tests). Configure per terminal via `communicationType`.
>
> **Scope:** Additive LMS types only. Existing **SIP** and **NCIP** handlers, settings, routes, and response contracts stay unchanged.
>
> **Rule:** Protocol is chosen by per-terminal `communicationType`, never by the request body.

---

## 1. Purpose

Reimplement three ICS LMS stacks in this self-service backend so the UI keeps one REST surface for lookup / issue / return / renew.

| LMS | Protocol | Transport | Config family |
|-----|----------|-----------|---------------|
| **AUTOLIB** | SIP2 (variant) | TCP | `sipHost`, `sipPort`, `sipUsername`, `sipPassword`, … |
| **SOUL** | SIP2 (variant) | TCP | Same SIP keys |
| **EGRANTALAYA** | SOAP 1.1 | HTTP POST to `.asmx` | `egrantalayaHost`, username/password, cluster, agency |

**Supported operations (all three):** `LookupUser`, `LookupItem` / `BookDetails`, `Checkout`, `Checkin`, `Renew`

**Out of scope for these three:** Hold/Reserve, Library Collection (Koha-only), Pay Fine

**Do not change:** SIP handler, NCIP handler, Koha/library-collection paths, or Central Admin sync fields unless explicitly required later.

---

## 2. Architecture (fits current project)

```
Self-service client
  → Existing LMS APIs (lookup / issue / return / renew)
  → loadLmsCommunicationConfig()  // communicationType from businessinstitute
  → Handler factory
       ├─ SIP            (existing — unchanged)
       ├─ NCIP           (existing — unchanged)
       ├─ AUTOLIB        (new — SIP2 wrapper, checksum forced off)
       ├─ SOUL           (new — SIP2 wrapper, overdue cleared)
       └─ EGRANTALAYA    (new — SOAP client)
  → External LMS
  → Normalize to the same JSON contract already used by SIP/NCIP
```

### Existing wiring to extend (do not rewrite)

| Concern | Current path |
|---------|--------------|
| Handler interface | `src/modules/lms/handlers/base/ILmsHandler.js` |
| Factory registry | `src/modules/lms/handlers/registry/handlerRegistry.js` |
| Registration | `src/modules/lms/bootstrap.js` |
| Config loader | `src/integrations/lms/settings/lmsCommunicationSettingsLoader.js` |
| Type allow-list | `src/integrations/lms/settings/communicationType.js` |
| Setting keys | `src/integrations/lms/settings/lmsSettingKeys.js` |
| Shared SIP2 stack | `src/integrations/sip2/` |
| Session pool | `src/modules/lms/services/lmsSessionPool.js` |
| Service | `src/modules/lms/services/lmsService.js` |
| Routes | `routes/v1/lmsRoutes.js` |

### Implemented modules (this repo)

Same layout as `sip2` / `ncip`:

```
src/integrations/
  sip2/                 # shared SIP2 stack (existing)
  ncip/                 # NCIP package (existing)
  autolib/
    autoLibHandler.js
    sipAutoLib.js       # checksum-off policy
  soul/
    soulHandler.js
    sipSoul.js          # overdue-clear policy
  egrantalaya/
    egrantalayaHandler.js
    soapActions.js
    client/egrantalayaHttpClient.js
    builders/soapBuilders.js
    parsers/soapParsers.js
```

| Concern | Path |
|---------|------|
| AUTOLIB | `src/integrations/autolib/` |
| SOUL | `src/integrations/soul/` |
| EGRANTALAYA | `src/integrations/egrantalaya/` |
| Setting seeds | `src/database/bootstrap/data/defaultEgrantalayaSettings.js` |
| Migration | `src/database/migrations/20260722120000-seed-egrantalaya-business-settings.js` |
| Unit tests | `src/tests/unit/autolib-soul-sip.test.js`, `egrantalaya-soap.test.js` |

`modules/lms/handlers/{autoLib,soul,egrantalaya}Handler.js` re-export from integrations for a stable import path. SIP/NCIP handlers stay unchanged under `modules/lms/handlers/`.

---

## 3. Handler contract

Every LMS handler (including the three new ones) must implement:

| Method | Purpose |
|--------|---------|
| `initialize()` | TCP connect (AUTOLIB/SOUL); no-op for EGRANTALAYA |
| `login()` | SIP login `93` + status `99`; no-op for EGRANTALAYA |
| `lookupUser({ uid / patronid })` | Patron info + loans |
| `lookupItem({ itemid })` | Item title / validity |
| `getBookDetails({ barcode })` | Same as item lookup, richer mapping (if used by book-details route) |
| `checkout({ patronid, itemid[] })` | Issue |
| `checkin({ itemid[] })` | Return |
| `renew({ patronid, itemid[] })` | Renew |
| `close()` | Close TCP; no-op for SOAP |
| `isSessionAlive()` | TCP session check; always `true` for EGRANTALAYA |

### Factory registration (add alongside SIP/NCIP)

```js
registerHandler("AUTOLIB", (config) => new AutoLibHandler(config));
registerHandler("SOUL", (config) => new SoulHandler(config));
registerHandler("EGRANTALAYA", (config) => new EgrantalayaHandler(config));
// existing:
// registerHandler("SIP", ...)
// registerHandler("NCIP", ...)
```

Update `ALLOWED_COMMUNICATION_TYPES` to:

```js
["SIP", "NCIP", "AUTOLIB", "SOUL", "EGRANTALAYA"]
```

---

## 4. Configuration

**Do not put protocol in the API body.** Store per kiosk/terminal via `businessinstitute` + `businesssettings`.

### Routing switch

```
communicationType = SIP | NCIP | AUTOLIB | SOUL | EGRANTALAYA
```

### AUTOLIB & SOUL (SIP transport keys)

Reuse the existing SIP setting keys:

| Key | Meaning | Typical default |
|-----|---------|-----------------|
| `sipHost` | ACS host/IP | LMS server IP |
| `sipPort` | ACS port | `6001` |
| `sipUsername` | SIP CN | e.g. `SIP1` |
| `sipPassword` | SIP CO / terminal password AC | e.g. `SIP1` |
| `sipTimeoutMs` | Connect/send timeout | `3000` |
| `sipRetryLimit` | Retries | `2` |
| `sipChecksumEnabled` | SIP checksum | `0` / `1` |

**Policy differences (only):**

| Type | Checksum |
|------|----------|
| **AUTOLIB** | Always force `checksum_enabled = false` (ignore UI setting) |
| **SOUL** | Keep `sipChecksumEnabled` as configured |
| **SIP** (existing) | Unchanged — keep current behavior |

Built config shape for AUTOLIB/SOUL:

```json
{
  "institute_id": 1,
  "communication_type": "AUTOLIB",
  "host": "...",
  "port": 6001,
  "username": "...",
  "password": "...",
  "timeout_ms": 3000,
  "retry_limit": 2,
  "checksum_enabled": false
}
```

### EGRANTALAYA (SOAP) — new setting keys

| Key | Meaning | Default |
|-----|---------|---------|
| `egrantalayaHost` | Full SOAP URL (`.asmx`) | required |
| `egrantalayaUsername` | SOAP header `userName` | required |
| `egrantalayaPassword` | SOAP password (**trim spaces**) | required |
| `egrantalayaCluster` | `<Cluster>` | required |
| `egrantalayaAgencyCode` | `<agencyCode>` | required |
| `egrantalayaTimeoutMs` | HTTP timeout | `20000` |

Built config shape:

```json
{
  "institute_id": 1,
  "communication_type": "EGRANTALAYA",
  "host": "http://server/path/service.asmx",
  "username": "...",
  "password": "...",
  "cluster": "...",
  "agency_code": "...",
  "timeout_ms": 20000,
  "retry_limit": 0
}
```

**Host validation:** Reject if host is literally `EGRANTALAYA`, `SIP`, `NCIP`, `AUTOLIB`, `SOUL`, etc. It must be a real URL (prepend `http://` when only a host/path is stored).

Add these keys to `lmsSettingKeys.js` and default seeds **without renaming or removing** existing SIP/NCIP keys.

---

## 5. Unified API contract

Mirror the existing self-service LMS endpoints. The client stays protocol-agnostic.

| Endpoint (existing) | Handler method | Body |
|---------------------|----------------|------|
| Lookup patron | `lookupUser` | `{ insid, terminalid?, uid }` |
| Lookup item | `lookupItem` | `{ insid, terminalid?, itemid: [] }` |
| Checkout | `checkout` | `{ insid, terminalid?, patronid, itemid: [] }` |
| Checkin | `checkin` | `{ insid, terminalid?, itemid: [] }` |
| Renew | `renew` | `{ insid, terminalid?, patronid, itemid: [] }` |
| Book details (if used) | `getBookDetails` | `{ barcode: [] }` |

### Normalized responses (same as current SIP/NCIP contract)

**Lookup user (success):**

```json
{
  "status": true,
  "message": "success",
  "patronid": "K00001",
  "name": "...",
  "department": "",
  "email": "",
  "mobile": "",
  "photo": null,
  "fine": "0",
  "limit": "0",
  "loaneditemscount": "1",
  "loaneditems": [
    { "itemid": "...", "title": "...", "duedate": "YYYY-MM-DD", "fine": "0" }
  ],
  "overdueitemscount": "0",
  "overdueitems": []
}
```

**Checkout / checkin / renew:**

```json
{
  "status": true,
  "message": "success",
  "patronid": "K00001",
  "data": [
    { "itemid": "BK001", "status": "SUCCESS", "title": "...", "duedate": "YYYY-MM-DD" },
    { "itemid": "BK002", "status": "FAIL", "title": "", "remarks": "..." }
  ]
}
```

| Failure class | HTTP | Behavior |
|---------------|------|----------|
| Per-item LMS failure | `200` | Row with `status: "FAIL"` |
| Transport / unreachable LMS | `502` | Hard error |
| Outer / operation timeout | `504` or existing timeout mapping | Hard error |

Do not invent a parallel response shape for these three LMS types.

---

## 6. AUTOLIB — SIP2 TCP variant

### Flow

1. TCP connect to `sipHost:sipPort`
2. Login message type `93`
3. ACS status `99` (must be online)
4. Operations via shared SIP2 builders/parsers
5. Keep session pooled; recycle on idle/error

### SIP messages (ICS builders)

| Op | Request | Response |
|----|---------|----------|
| Login | `9300CN{user}\|CO{pass}\|CP{location}\|` | Login OK |
| Status | `99{status}{maxPrint}{protocol}` e.g. `9909992.00` | Online flag |
| Patron info | `63` + timestamp + summary + AO/AA/AC | `64` |
| Item info | `17` + timestamp + AO/AB/AC | `18` |
| Checkout | `11YN` + timestamps + AO/AA/AB/AC | `12` |
| Checkin | `09N` + timestamps + AP/AO/AB/AC | `10` |
| Renew | `29YN` + timestamps + AO/AA/AB/AC | `30` |

Field tags: `AO` = institution, `AA` = patron, `AB` = item, `AC` = terminal password, `CN`/`CO`/`CP` = login.

### AUTOLIB-only rules

- Always force `checksum_enabled: false` (matches .NET `SIPAutoLib` / `recChkSum`).
- Reuse the same SIP stack as existing generic SIP; only config/policy differs.
- Fine helpers (`parseFineResponse` on `|AA` / `|PK`) exist for parity but are **optional** — skip unless Autolib fine quirks are needed.

### Pseudocode

```js
class AutoLibHandler {
  constructor(config) {
    this.config = { ...config, checksum_enabled: false };
    this.client = new SipTcpClient(this.config);
  }
  async initialize() { await this.client.connect(); }
  async login() {
    // 93 login → parse OK
    // 99 status → must be online
  }
  // lookupUser / lookupItem / checkout / checkin / renew → same as SIP
}
```

Prefer composing/wrapping the existing `SipHandler` rather than duplicating message logic.

---

## 7. SOUL — SIP2 TCP variant

Same as AUTOLIB/SIP except:

1. **Checksum:** respect `sipChecksumEnabled` (do not force off).
2. **Overdue clearing:** after patron lookup, always return:

```js
{
  ...lookupResult,
  overdueitemscount: "0",
  overdueitems: []
}
```

This matches .NET `MeansOfComm` for SIPSoul / SIPUOK / SIPNalsar / SIPAgaKhan.

Everything else (login, checkout, checkin, renew, item info) = shared SIP2 stack.

---

## 8. EGRANTALAYA — SOAP HTTP

Parity target: .NET `egranwebL1`. **Stateless** — no login/session.

### HTTP

```
POST {egrantalayaHost}
Content-Type: text/xml; charset=utf-8
Accept: */*
SOAPAction: "{action}"   // quoted
User-Agent: PostmanRuntime/7.51.1
Body: SOAP 1.1 XML envelope
Timeout: egrantalayaTimeoutMs (default 20000)
```

### SOAPAction map (casing matters)

| Operation | SOAPAction |
|-----------|------------|
| LookupUser | `http://tempuri.org/LookupUser` |
| LookupItem | `http://tempuri.org/Lookupitem` ← **lowercase `i`** |
| CheckOutItem | `http://tempuri.org/CheckOutItem` |
| CheckInItem | `http://tempuri.org/CheckInItem` |
| RenewItem | `http://tempuri.org/RenewItem` |

### Envelope pattern

Every request:

```xml
<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Header>
    <RFIDUserDetails xmlns="http://tempuri.org/">
      <userName>{username}</userName>
      <password>{password trimmed}</password>
    </RFIDUserDetails>
  </soap:Header>
  <soap:Body>
    <!-- operation-specific -->
  </soap:Body>
</soap:Envelope>
```

### Bodies

**LookupUser**

```xml
<LookupUser xmlns="http://tempuri.org/">
  <Cluster>...</Cluster>
  <agencyCode>...</agencyCode>
  <memberCode>{patronId}</memberCode>
</LookupUser>
```

**LookupItem** — element name is `Lookupitem` (lowercase `i`)

```xml
<Lookupitem xmlns="http://tempuri.org/">
  <Cluster>...</Cluster>
  <agencyCode>...</agencyCode>
  <itemCode>{itemId}</itemCode>
</Lookupitem>
```

**CheckOutItem / RenewItem**

```xml
<CheckOutItem xmlns="http://tempuri.org/">
  <Cluster>...</Cluster>
  <agencyCode>...</agencyCode>
  <memberCode>{patronId}</memberCode>
  <itemCode>{itemId}</itemCode>
</CheckOutItem>
```

**CheckInItem** — credentials also in body (ICS/.NET quirk)

```xml
<CheckInItem xmlns="http://tempuri.org/">
  <userName>...</userName>
  <password>...</password>
  <Cluster>...</Cluster>
  <agencyCode>...</agencyCode>
  <itemCode>{itemId}</itemCode>
</CheckInItem>
```

### Response parsing

| Op | Success signals | Failure |
|----|-----------------|---------|
| LookupUser | `IsSuccess = true`; membername, amount_due, LoanedItems (accession, title, due_date) | `"Not a Valid Patron"`; overdue always empty |
| LookupItem | `itemDetail` and/or title | Item not found |
| Checkout/Renew | no `ProblemType`; read title, due_date | `ProblemType` text → FAIL |
| Checkin | no `ProblemType`; patron from `MemberCode` | `ProblemType` → FAIL |

**Bulk ops:** one SOAP call per item; catch errors per item and return FAIL row (do not abort the whole batch).

Escape XML in all field values (`& < > " '`).

---

## 9. Comparison matrix

| Aspect | SIP (existing) | AUTOLIB | SOUL | EGRANTALAYA | NCIP (existing) |
|--------|----------------|---------|------|-------------|-----------------|
| Transport | TCP SIP2 | TCP SIP2 | TCP SIP2 | HTTP SOAP | NCIP HTTP |
| Session | Login + pool | Login + pool | Login + pool | Stateless | Per existing handler |
| Host config | sipHost/sipPort | same | same | egrantalayaHost URL | ncipHost |
| Checksum | As configured | Always off | Configurable | N/A | N/A |
| Overdue on lookup | Existing behavior | Yes (enriched) | Always cleared | Always empty | Existing behavior |
| Bulk items | Sequential SIP | Sequential SIP | Sequential SIP | Sequential SOAP | Existing behavior |
| Hold | No (unless already) | No | No | No | No |

---

## 10. Implementation checklist

- [x] Extend `ALLOWED_COMMUNICATION_TYPES` with `AUTOLIB`, `SOUL`, `EGRANTALAYA` (keep SIP/NCIP).
- [x] Add EGRANTALAYA setting keys + bootstrap seeds; keep SIP/NCIP keys intact.
- [x] Config loader: branch by type → SIP-family config for AUTOLIB/SOUL, SOAP config for EGRANTALAYA; leave SIP/NCIP builders as-is.
- [x] Register three new factories in `bootstrap.js` next to SIP/NCIP.
- [x] AUTOLIB/SOUL: thin wrappers over shared SIP2 / `SipHandler`.
- [x] AUTOLIB: force checksum off.
- [x] SOUL: clear overdue after `lookupUser`.
- [x] EGRANTALAYA: axios SOAP client; exact SOAPAction + `Lookupitem` casing; CheckIn body credentials; trim password.
- [x] Normalize all responses to the **existing** JSON contract (section 5).
- [x] Session pool keys for AUTOLIB/SOUL (host:port) and EGRANTALAYA (URL).
- [x] Reject protocol-name-as-host values.
- [x] Skip hold, library collection, Autolib stub APIs unless needed later.
- [x] Do **not** change SIP/NCIP request validation, UI contracts, or Central Admin fields for this work.

**Ops follow-up:** run `npm run db:migrate` to seed EGRANTALAYA settings on existing DBs, then set per-terminal `communicationType` + credentials in admin.

---

## 11. Smoke tests

| Test | Expect |
|------|--------|
| AUTOLIB login + lookupUser | Patron name + loans |
| SOUL lookupUser with overdues on ACS | `overdueitems: []` |
| EGRANTALAYA LookupUser | SOAP + `IsSuccess` |
| EGRANTALAYA LookupItem with wrong casing `LookupItem` | Should fail — proves lowercase `i` is required |
| Checkout one good + one bad item | Mixed SUCCESS/FAIL |
| CheckInItem without body username/password | Likely fail against real eGranthalaya |
| Host = `"EGRANTALAYA"` | Config validation error |
| Existing SIP terminal still works | Unchanged behavior |
| Existing NCIP terminal still works | Unchanged behavior |

Suggested unit tests (new files only):

- `src/tests/unit/autolib-sipautolib.test.js`
- `src/tests/unit/soul-sip.test.js`
- `src/tests/unit/egrantalaya-soap.test.js`

---

## 12. Pitfalls

1. **`Lookupitem` / SOAPAction `Lookupitem`** — lowercase `i` is intentional.
2. **CheckInItem** must repeat username/password in the body.
3. **EGRANTALAYA password** must be trimmed.
4. **AUTOLIB** always disables SIP checksum.
5. **SOUL** never exposes overdue lists to the UI.
6. **EGRANTALAYA** never returns overdue lists.
7. Same REST surface for all LMS — wrong `communicationType` silently hits the wrong stack.
8. Hold is not implemented for these three.
9. ICS Central Admin sync fields (branch / system / university) on checkout/checkin/renew can be omitted in self-service if you do not sync to Central Admin.
10. Do not overwrite SIP or NCIP defaults, options lists, or handler registration when adding these types.

---

## 13. ICS reference (parity source)

Use ICS only as a behavior reference. Implement inside this project's module layout.

| Topic | ICS path (reference) |
|-------|----------------------|
| AUTOLIB handler | `src/integrations/autolib/autoLibHandler.js` |
| AUTOLIB helpers | `src/integrations/autolib/sipAutoLib.js` |
| SOUL handler | `src/integrations/soul/soulHandler.js` |
| SOUL helpers | `src/integrations/soul/sipSoul.js` |
| EGRANTALAYA handler | `src/integrations/egrantalaya/egrantalayaHandler.js` |
| SOAP builders | `src/integrations/egrantalaya/soapBuilders.js` |
| SOAP parsers | `src/integrations/egrantalaya/soapParsers.js` |
| SOAP actions | `src/integrations/egrantalaya/soapActions.js` |
| HTTP client | `src/integrations/egrantalaya/egrantalayaHttpClient.js` |
| SIP messages | `src/integrations/sip2/builders/sipBuilder.js` |
| Response normalize | `src/integrations/sip2/normalizers/sipNormalizer.js` |
| Registration | `src/modules/lms/bootstrap.js` |
| Config loader | `src/integrations/lms/settings/lmsCommunicationSettingsLoader.js` |

---

## 14. Non-goals (protect existing concepts)

| Keep as-is | Why |
|------------|-----|
| `communicationType = SIP` | Generic SIP path already works |
| `communicationType = NCIP` | Separate transport and settings |
| SIP/NCIP setting keys and seed defaults | Existing terminals depend on them |
| Current LMS REST body/response shapes | UI already consumes them |
| Library collection / hold / pay-fine | Not part of AUTOLIB/SOUL/EGRANTALAYA |
| Rewriting shared SIP2 for Autolib quirks | Policy wrappers only |

**Bottom line:** add three handlers + settings + factory entries. Route by `communicationType`. Reuse SIP2 for AUTOLIB/SOUL. Add a SOAP client for EGRANTALAYA. Leave SIP and NCIP alone.
