import { ILmsHandler } from "./base/ILmsHandler.js";
import { SipTcpClient } from "../../../integrations/sip2/client/sipTcpClient.js";
import {
  buildCheckinMessage,
  buildCheckoutMessage,
  buildItemInfoMessage,
  buildLoginMessage,
  buildPatronInfoSummary,
  buildRenewMessage,
  buildStatusMessage
} from "../../../integrations/sip2/builders/sipBuilder.js";
import {
  parseCheckinResponse,
  parseCheckoutResponse,
  parseItemInfoResponse,
  parseLoginResponse,
  parseRenewResponse,
  parseStatusResponse
} from "../../../integrations/sip2/parsers/sipParser.js";
import {
  buildFineLookup,
  buildLoanedAndOverdueIds,
  buildPatronLoanItem,
  CHARGED_PATRON_INFO_SUMMARY,
  collectPatronCategoryIds,
  FINE_PATRON_INFO_SUMMARY,
  OVERDUE_PATRON_INFO_SUMMARY,
  PATRON_PROFILE_SUMMARY,
  requestPatronInfo,
  resolveItemFine
} from "../../../integrations/sip2/services/sipPatronLookupService.js";
import {
  normalizeBookDetails,
  normalizeCheckinBulk,
  normalizeCheckoutBulk,
  normalizeLookupItem,
  normalizeLookupUser,
  normalizeRenewBulk
} from "../../../integrations/sip2/normalizers/sipNormalizer.js";

const CHARGED_CIRCULATION_STATUSES = new Set(["04", "05", "06", "07"]);

export class SipHandler extends ILmsHandler {
  constructor(config) {
    super();
    this.config = config;
    this.client = new SipTcpClient(config);
    this.sessionReady = false;
  }

  async initialize() {
    await this.client.connect();
  }

  async login() {
    if (this.sessionReady && this.client.connected) {
      return;
    }

    const loginMessage = buildLoginMessage({
      username: this.config.username || "",
      password: this.config.password || "",
      location: this.config.institute_id || ""
    });
    const loginRaw = await this.client.send(loginMessage);
    const login = parseLoginResponse(loginRaw);
    if (!login.ok) {
      this.sessionReady = false;
      throw new Error("SIP login failed");
    }

    const statusRaw = await this.client.send(buildStatusMessage({}));
    const status = parseStatusResponse(statusRaw);
    if (!status.online) {
      this.sessionReady = false;
      throw new Error("SIP ACS status is offline");
    }

    this.sessionReady = true;
  }

  async fetchItemInfo(institutionId, itemId) {
    const raw = await this.client.send(
      buildItemInfoMessage({
        institutionId,
        itemId,
        terminalPassword: this.config.password || ""
      })
    );
    return parseItemInfoResponse(raw);
  }

  async lookupUser(payload) {
    const institutionId = String(payload.insid ?? this.config.institute_id ?? "");
    const terminalPassword = this.config.password || "";
    const patronId = payload.uid;
    const send = (message) => this.client.send(message);
    const baseOptions = {
      institutionId,
      patronId,
      terminalPassword
    };

    const profileOnly = Boolean(payload.profileOnly);
    const { parsed: profile } = await requestPatronInfo(send, {
      ...baseOptions,
      summary: profileOnly ? PATRON_PROFILE_SUMMARY : CHARGED_PATRON_INFO_SUMMARY
    });
    const base = normalizeLookupUser(profile);
    if (!base.status || profileOnly) {
      return base;
    }

    const institutionForItems = profile.institutionId || institutionId;
    const patronOptions = {
      ...baseOptions,
      institutionId: institutionForItems
    };

    let chargedIds = [...new Set(profile.chargedItems)];
    if (chargedIds.length < profile.chargedItemsCount) {
      chargedIds = await collectPatronCategoryIds(send, {
        ...patronOptions,
        summary: CHARGED_PATRON_INFO_SUMMARY
      }, {
        totalCount: profile.chargedItemsCount,
        fieldTag: "AU"
      });
    }

    const overdueIds = profile.overdueItemsCount
      ? await collectPatronCategoryIds(send, {
          ...patronOptions,
          summary: OVERDUE_PATRON_INFO_SUMMARY
        }, {
          totalCount: profile.overdueItemsCount,
          fieldTag: "AT"
        })
      : [];

    const fineLines = profile.fineItemsCount
      ? await collectPatronCategoryIds(send, {
          ...patronOptions,
          summary: FINE_PATRON_INFO_SUMMARY
        }, {
          totalCount: profile.fineItemsCount,
          fieldTag: "AV"
        })
      : [];
    const fineLookup = buildFineLookup(fineLines);

    const { loanedIds, overdueIds: overdueItemIds } = buildLoanedAndOverdueIds(
      chargedIds,
      overdueIds
    );

    const enrichItems = async (itemIds) => {
      const rows = [];
      for (const itemId of itemIds) {
        const itemInfo = await this.fetchItemInfo(institutionForItems, itemId);
        rows.push(
          buildPatronLoanItem({
            itemId,
            itemInfo,
            fine: resolveItemFine(itemInfo.title, fineLookup)
          })
        );
      }
      return rows;
    };

    const loaneditems = await enrichItems(loanedIds);
    const overdueitems = await enrichItems(overdueItemIds);

    return {
      ...base,
      loaneditemscount: String(loaneditems.length),
      loaneditems,
      overdueitemscount: String(overdueitems.length),
      overdueitems
    };
  }

  async lookupItem(payload) {
    const raw = await this.client.send(
      buildItemInfoMessage({
        institutionId: payload.insid,
        itemId: payload.itemid,
        terminalPassword: this.config.password || ""
      })
    );
    return normalizeLookupItem(parseItemInfoResponse(raw));
  }

  async getBookDetails(payload) {
    const institutionId = payload.insid;
    const barcode = payload.barcode || payload.itemid;
    const send = (message) => this.client.send(message);
    const raw = await send(
      buildItemInfoMessage({
        institutionId,
        itemId: barcode,
        terminalPassword: this.config.password || ""
      })
    );
    const parsed = parseItemInfoResponse(raw);
    let patronCategory = "";

    if (
      parsed.validItem &&
      !parsed.owner &&
      CHARGED_CIRCULATION_STATUSES.has(String(parsed.circulationStatus || "").trim())
    ) {
      const patronId = parsed.patronId || payload.borrowerCardId;
      if (patronId) {
        const { parsed: profile } = await requestPatronInfo(send, {
          institutionId,
          patronId,
          terminalPassword: this.config.password || "",
          summary: buildPatronInfoSummary()
        });
        patronCategory = profile.patronCategory || "";
      }
    }

    return normalizeBookDetails({ ...parsed, patronCategory }, barcode);
  }

  async enrichCheckoutRenewRow(row, payload) {
    if (row?.dueDate) {
      return row;
    }
    const itemId = row?.itemId || "";
    if (!itemId) {
      return row;
    }
    try {
      const institutionId = String(payload?.insid ?? this.config.institutionId ?? "").trim();
      const raw = await this.client.send(
        buildItemInfoMessage({
          institutionId,
          itemId,
          terminalPassword: this.config.password || ""
        })
      );
      const itemInfo = parseItemInfoResponse(raw);
      return {
        ...row,
        title: row.title || itemInfo.title || "",
        dueDate: itemInfo.dueDate || ""
      };
    } catch {
      return row;
    }
  }

  async checkout(payload) {
    const rows = [];
    for (const itemId of payload.itemid) {
      const raw = await this.client.send(
        buildCheckoutMessage({
          institutionId: payload.insid,
          patronId: payload.patronid,
          itemId,
          terminalPassword: this.config.password || ""
        })
      );
      const parsed = parseCheckoutResponse(raw);
      rows.push(
        await this.enrichCheckoutRenewRow(
          {
            ...parsed,
            itemId: parsed.itemId || String(itemId)
          },
          payload
        )
      );
    }
    return normalizeCheckoutBulk(payload.patronid, rows);
  }

  async checkin(payload) {
    const rows = [];
    for (const itemId of payload.itemid) {
      const raw = await this.client.send(
        buildCheckinMessage({
          institutionId: payload.insid,
          itemId,
          terminalPassword: this.config.password || ""
        })
      );
      rows.push(parseCheckinResponse(raw));
    }
    return normalizeCheckinBulk(rows);
  }

  async renew(payload) {
    const rows = [];
    for (const itemId of payload.itemid) {
      const raw = await this.client.send(
        buildRenewMessage({
          institutionId: payload.insid,
          patronId: payload.patronid,
          itemId,
          terminalPassword: this.config.password || ""
        })
      );
      const parsed = parseRenewResponse(raw);
      rows.push(
        await this.enrichCheckoutRenewRow(
          {
            ...parsed,
            itemId: parsed.itemId || String(itemId)
          },
          payload
        )
      );
    }
    return normalizeRenewBulk(payload.patronid, rows);
  }

  async close() {
    this.sessionReady = false;
    await this.client.close();
  }
}
