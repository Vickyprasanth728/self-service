import { ILmsHandler } from "./base/ILmsHandler.js";
import { NcipHttpClient } from "../../../integrations/ncip/client/ncipHttpClient.js";
import { compileTemplate } from "../../../integrations/ncip/templates/ncipTemplateService.js";
import {
  loadNcipSettings,
  requireTerminalAutoId
} from "../../../integrations/ncip/settings/ncipSettingsLoader.js";
import {
  parseCheckinResponse,
  parseCheckoutResponse,
  parseLookupItemResponse,
  parseLookupUserResponse,
  parseRenewResponse
} from "../../../integrations/ncip/parsers/ncipResponseParser.js";
import { normalizeBookDetails } from "../../../integrations/sip2/normalizers/sipNormalizer.js";
import { formatDueDate } from "../../../integrations/sip2/services/patronLoanService.js";

const buildFailureRow = (itemid, error, extras = {}) => ({
  itemid: String(itemid),
  status: "FAIL",
  title: extras.title || "",
  duedate: formatDueDate(extras.duedate) || "",
  remarks: error.message || "NCIP operation failed"
});

const buildAgencyOverrides = (agencyId) => {
  if (!agencyId) {
    return {};
  }
  return {
    fromAgencyId: agencyId,
    toAgencyId: agencyId,
    itemAgencyId: agencyId,
    fromSystemId: agencyId,
    toSystemId: agencyId
  };
};

const findLoanedItemTitle = (lookupUserResult, itemid) =>
  lookupUserResult?.loaneditems?.find((row) => String(row?.itemid) === String(itemid))?.title || "";

export class NcipHandler extends ILmsHandler {
  constructor(config) {
    super();
    this.config = config;
    this.client = new NcipHttpClient(config);
  }

  async initialize() {}

  async login() {}

  async executeTemplate(operation, payload) {
    const terminalId = await requireTerminalAutoId(payload, this.config.institute_id);
    const data = await loadNcipSettings({
      operation,
      instituteId: this.config.institute_id,
      terminalId,
      payload
    });
    const xml = await compileTemplate(operation, data);
    const raw = await this.client.send(xml);
    return { raw, terminalId };
  }

  async lookupUser(payload) {
    const { raw } = await this.executeTemplate("lookupUser", payload);
    return parseLookupUserResponse(raw);
  }

  async resolveLookupItem(payload) {
    const itemId = String(payload.itemid ?? payload.itemId ?? "").trim();
    const { raw } = await this.executeTemplate("lookupItem", { ...payload, itemid: itemId });
    const parsed = parseLookupItemResponse(raw, itemId);

    if (!parsed.found) {
      return parsed;
    }

    if (parsed.title) {
      return parsed;
    }

    const agencyOverrides =
      !payload.fromAgencyId && !payload.toAgencyId && !payload.itemAgencyId
        ? buildAgencyOverrides(parsed.agencyid)
        : {};
    if (Object.keys(agencyOverrides).length) {
      const retry = parseLookupItemResponse(
        (await this.executeTemplate("lookupItem", { ...payload, itemid: itemId, ...agencyOverrides })).raw,
        itemId
      );
      if (retry.found && (retry.title || retry.currentBorrowerId)) {
        return retry;
      }
    }

    return parsed;
  }

  async resolveLookupItemTitle(payload, parsed) {
    if (parsed.title) {
      return parsed.title;
    }

    const borrowerId = parsed.currentBorrowerId;
    if (!borrowerId) {
      return "";
    }

    try {
      const lookupUserResult = await this.lookupUser({
        ...payload,
        ...buildAgencyOverrides(parsed.agencyid),
        uid: borrowerId,
        userId: borrowerId,
        loanedItemsDesired: true
      });
      return findLoanedItemTitle(lookupUserResult, parsed.itemid || payload.itemid);
    } catch {
      return "";
    }
  }

  buildLookupItemNotFound(itemid) {
    return {
      status: false,
      message: "Item not found",
      itemid: String(itemid),
      title: "Item not found"
    };
  }

  async lookupItem(payload) {
    const itemId = String(payload.itemid ?? payload.itemId ?? "").trim();
    try {
      const parsed = await this.resolveLookupItem({ ...payload, itemid: itemId });

      if (!parsed.found) {
        return this.buildLookupItemNotFound(parsed.itemid || itemId);
      }

      const title = (await this.resolveLookupItemTitle(payload, parsed)) || parsed.title || "";
      if (!title.trim()) {
        return this.buildLookupItemNotFound(parsed.itemid || itemId);
      }

      return {
        status: true,
        message: "",
        itemid: parsed.itemid || itemId,
        title
      };
    } catch (error) {
      if (error instanceof AppError && error.statusCode < 500) {
        return this.buildLookupItemNotFound(itemId);
      }
      throw error;
    }
  }

  async getBookDetails(payload) {
    const barcode = String(payload.barcode || payload.itemid || "");
    const parsed = await this.resolveLookupItem({
      ...payload,
      itemid: barcode
    });
    const title = (await this.resolveLookupItemTitle(payload, parsed)) || "";
    if (!title.trim() && !parsed.itemid?.trim()) {
      return {
        status: false,
        message: "Item not found"
      };
    }

    return normalizeBookDetails(
      {
        validItem: true,
        itemId: parsed.itemid || barcode,
        title,
        circulationStatus: "03",
        dueDate: "",
        feeAmount: "0",
        mediaType: "",
        owner: "",
        currentLocation: parsed.agencyid || "",
        permanentLocation: parsed.agencyid || "",
        location: parsed.agencyid || "",
        screenMessage: ""
      },
      barcode
    );
  }

  async lookupItemTitleFallback(payload, itemid, cache) {
    const cacheKey = String(itemid);
    if (cache?.has(cacheKey)) {
      return cache.get(cacheKey);
    }

    let title = "";
    try {
      const result = await this.lookupItem({
        ...payload,
        itemid: cacheKey
      });
      title = result?.title || "";
    } catch {
      title = "";
    }

    cache?.set(cacheKey, title);
    return title;
  }

  async checkout(payload) {
    const results = [];
    const titleCache = new Map();
    for (const itemid of payload.itemid) {
      try {
        const { raw } = await this.executeTemplate("checkout", {
          ...payload,
          itemid: String(itemid)
        });
        const result = parseCheckoutResponse(raw);
        const resolvedItemId = result.itemid || String(itemid);
        const resolvedTitle =
          result.title ||
          (await this.lookupItemTitleFallback(payload, resolvedItemId, titleCache));
        const duedate = formatDueDate(result.duedate) || "";
        if (result.ok) {
          results.push({
            itemid: resolvedItemId,
            status: "SUCCESS",
            title: resolvedTitle,
            duedate
          });
        } else {
          results.push(
            buildFailureRow(resolvedItemId, new Error(result.problems[0]?.detail), {
              title: resolvedTitle,
              duedate
            })
          );
        }
      } catch (error) {
        results.push(buildFailureRow(itemid, error));
      }
    }

    return {
      status: true,
      patronid: payload.patronid,
      data: results
    };
  }

  async checkin(payload) {
    const results = [];
    const titleCache = new Map();
    let patronid = "";
    for (const itemid of payload.itemid) {
      const preflightTitle = await this.lookupItemTitleFallback(payload, itemid, titleCache);
      try {
        const { raw } = await this.executeTemplate("checkin", {
          ...payload,
          itemid: String(itemid)
        });
        const result = parseCheckinResponse(raw);
        patronid = patronid || result.patronid || "";
        if (result.ok) {
          const resolvedItemId = result.itemid || String(itemid);
          const resolvedTitle =
            result.title ||
            preflightTitle ||
            (await this.lookupItemTitleFallback(payload, resolvedItemId, titleCache));
          results.push({
            itemid: resolvedItemId,
            status: "SUCCESS",
            title: resolvedTitle,
            fine: result.fine || "0",
            hold: "N"
          });
        } else {
          results.push(buildFailureRow(itemid, new Error(result.problems[0]?.detail)));
        }
      } catch (error) {
        results.push(buildFailureRow(itemid, error));
      }
    }

    return {
      status: true,
      patronid,
      data: results
    };
  }

  async renew(payload) {
    const results = [];
    const titleCache = new Map();
    let patronid = payload.patronid || "";
    let name = "";
    for (const itemid of payload.itemid) {
      try {
        const { raw } = await this.executeTemplate("renew", {
          ...payload,
          itemid: String(itemid)
        });
        const result = parseRenewResponse(raw);
        patronid = patronid || result.patronid || "";
        name = name || result.name || "";
        const resolvedItemId = result.itemid || String(itemid);
        const resolvedTitle =
          result.title ||
          (await this.lookupItemTitleFallback(payload, resolvedItemId, titleCache));
        const duedate = formatDueDate(result.duedate) || "";
        if (result.ok) {
          results.push({
            itemid: resolvedItemId,
            status: "SUCCESS",
            title: resolvedTitle,
            duedate
          });
        } else {
          results.push(
            buildFailureRow(resolvedItemId, new Error(result.problems[0]?.detail), {
              title: resolvedTitle,
              duedate
            })
          );
        }
      } catch (error) {
        results.push(buildFailureRow(itemid, error));
      }
    }

    return {
      status: true,
      patronid,
      name,
      data: results
    };
  }

  async close() {}
}
