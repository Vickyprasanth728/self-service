import { ILmsHandler } from "../../modules/lms/handlers/base/ILmsHandler.js";
import { EgrantalayaHttpClient } from "./client/egrantalayaHttpClient.js";
import { EGRANTALAYA_SOAP_ACTIONS } from "./soapActions.js";
import {
  buildCheckInItemSoap,
  buildCheckOutItemSoap,
  buildLookupItemSoap,
  buildLookupUserSoap,
  buildRenewItemSoap
} from "./builders/soapBuilders.js";
import {
  parseCheckInResponse,
  parseCheckOutResponse,
  parseLookupItemResponse,
  parseLookupUserResponse,
  parseRenewResponse
} from "./parsers/soapParsers.js";
import { formatDueDate } from "../sip2/services/patronLoanService.js";
import { normalizeBookDetails } from "../sip2/normalizers/sipNormalizer.js";

const buildFailureRow = (itemid, remarks, extras = {}) => ({
  itemid: String(itemid),
  status: "FAIL",
  title: extras.title || "",
  duedate: formatDueDate(extras.duedate) || "",
  remarks: remarks || "EGRANTALAYA operation failed"
});

const toItemList = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => String(item)).filter(Boolean);
  }
  if (value === undefined || value === null || String(value).trim() === "") {
    return [];
  }
  return [String(value)];
};

/**
 * Stateless SOAP handler for eGranthalaya (ICS egranwebL1 parity).
 * Lives under integrations/egrantalaya (same pattern as sip2 / ncip packages).
 */
export class EgrantalayaHandler extends ILmsHandler {
  constructor(config) {
    super();
    this.config = {
      ...config,
      password: String(config.password ?? "").trim()
    };
    this.client = new EgrantalayaHttpClient(this.config);
  }

  credentials() {
    return {
      username: this.config.username || "",
      password: this.config.password || "",
      cluster: this.config.cluster || "",
      agencyCode: this.config.agency_code || ""
    };
  }

  async initialize() {}

  async login() {}

  isSessionAlive() {
    return true;
  }

  async lookupUser(payload) {
    const memberCode = String(payload.uid ?? payload.patronid ?? "").trim();
    const xml = buildLookupUserSoap({
      ...this.credentials(),
      memberCode
    });
    const raw = await this.client.send(EGRANTALAYA_SOAP_ACTIONS.LookupUser, xml);
    const result = parseLookupUserResponse(raw);
    if (result.status && !result.patronid) {
      result.patronid = memberCode;
    }
    return result;
  }

  async lookupItem(payload) {
    const itemCode = String(payload.itemid ?? payload.itemId ?? "").trim();
    const xml = buildLookupItemSoap({
      ...this.credentials(),
      itemCode
    });
    const raw = await this.client.send(EGRANTALAYA_SOAP_ACTIONS.LookupItem, xml);
    return parseLookupItemResponse(raw, itemCode);
  }

  async getBookDetails(payload) {
    const barcode = String(payload.barcode || payload.itemid || "").trim();
    const lookup = await this.lookupItem({ ...payload, itemid: barcode });
    if (!lookup.status) {
      return {
        status: false,
        message: lookup.message || "Item not found"
      };
    }
    return normalizeBookDetails(
      {
        validItem: true,
        itemId: lookup.itemid || barcode,
        title: lookup.title || "",
        circulationStatus: "03",
        dueDate: "",
        feeAmount: 0,
        feeType: "",
        mediaType: "Book",
        owner: "",
        currentLocation: "",
        permanentLocation: "",
        patronCategory: ""
      },
      barcode
    );
  }

  async checkout(payload) {
    const patronid = String(payload.patronid ?? "").trim();
    const results = [];
    for (const itemid of toItemList(payload.itemid)) {
      try {
        const xml = buildCheckOutItemSoap({
          ...this.credentials(),
          memberCode: patronid,
          itemCode: itemid
        });
        const raw = await this.client.send(EGRANTALAYA_SOAP_ACTIONS.CheckOutItem, xml);
        const parsed = parseCheckOutResponse(raw, itemid, patronid);
        if (parsed.ok) {
          results.push({
            itemid: parsed.itemId || itemid,
            status: "SUCCESS",
            title: parsed.title || "",
            duedate: formatDueDate(parsed.dueDate) || ""
          });
        } else {
          results.push(
            buildFailureRow(itemid, parsed.screenMessage, {
              title: parsed.title || "",
              duedate: parsed.dueDate || ""
            })
          );
        }
      } catch (error) {
        results.push(buildFailureRow(itemid, error.message));
      }
    }
    return {
      status: true,
      message: "success",
      patronid,
      data: results
    };
  }

  async checkin(payload) {
    const results = [];
    let patronid = "";
    for (const itemid of toItemList(payload.itemid)) {
      try {
        const xml = buildCheckInItemSoap({
          ...this.credentials(),
          itemCode: itemid
        });
        const raw = await this.client.send(EGRANTALAYA_SOAP_ACTIONS.CheckInItem, xml);
        const parsed = parseCheckInResponse(raw, itemid);
        patronid = patronid || parsed.patronId || "";
        if (parsed.ok) {
          results.push({
            itemid: parsed.itemId || itemid,
            status: "SUCCESS",
            title: parsed.title || "",
            fine: "0",
            hold: "N"
          });
        } else {
          results.push(buildFailureRow(itemid, parsed.screenMessage));
        }
      } catch (error) {
        results.push(buildFailureRow(itemid, error.message));
      }
    }
    return {
      status: true,
      message: "success",
      patronid,
      data: results
    };
  }

  async renew(payload) {
    const patronid = String(payload.patronid ?? "").trim();
    const results = [];
    for (const itemid of toItemList(payload.itemid)) {
      try {
        const xml = buildRenewItemSoap({
          ...this.credentials(),
          memberCode: patronid,
          itemCode: itemid
        });
        const raw = await this.client.send(EGRANTALAYA_SOAP_ACTIONS.RenewItem, xml);
        const parsed = parseRenewResponse(raw, itemid, patronid);
        if (parsed.ok) {
          results.push({
            itemid: parsed.itemId || itemid,
            status: "SUCCESS",
            title: parsed.title || "",
            duedate: formatDueDate(parsed.dueDate) || ""
          });
        } else {
          results.push(
            buildFailureRow(itemid, parsed.screenMessage, {
              title: parsed.title || "",
              duedate: parsed.dueDate || ""
            })
          );
        }
      } catch (error) {
        results.push(buildFailureRow(itemid, error.message));
      }
    }
    return {
      status: true,
      message: "success",
      patronid,
      data: results
    };
  }

  async close() {}
}
