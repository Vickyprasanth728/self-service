import { getMany, getSingle, parseVariableFields } from "../builders/sipBuilder.js";
import { stripChecksum } from "../utils/checksum.js";

const clean = (raw) => stripChecksum(raw);

const PATRON_INFO_COUNTS_OFFSET = 2 + 14 + 3 + 18;

const readFixedCount = (normalized, index) => {
  const start = PATRON_INFO_COUNTS_OFFSET + index * 4;
  const value = normalized.slice(start, start + 4);
  const count = Number.parseInt(value, 10);
  return Number.isFinite(count) ? count : 0;
};

const extractFieldValue = (normalized, tag) => {
  const match = normalized.match(new RegExp(`${tag}([^|]+)`));
  return match?.[1]?.trim() ?? "";
};

const KNOWN_ITEM_CIRCULATION_STATUSES = new Set([
  "03",
  "04",
  "05",
  "06",
  "07",
  "08",
  "09",
  "10",
  "11",
  "12"
]);

const parseCirculationStatus = (normalized) => {
  const match = normalized.match(/^18(\d{2})/);
  if (match) {
    return match[1];
  }
  return normalized[2] || "";
};

const isKnownItemInfo = ({ circulationStatus, title, location }) => {
  if (title?.trim() || location?.trim()) {
    return true;
  }
  return KNOWN_ITEM_CIRCULATION_STATUSES.has(circulationStatus);
};

export const extractRepeatedFieldValues = (raw, tag) => {
  const normalized = clean(raw);
  const matches = [];
  const regex = new RegExp(`${tag}([^|]+)`, "g");
  let match = regex.exec(normalized);
  while (match) {
    const value = match[1]?.trim();
    if (value) {
      matches.push(value);
    }
    match = regex.exec(normalized);
  }
  return matches;
};

export const parseLoginResponse = (raw) => {
  const normalized = clean(raw);
  if (!normalized.startsWith("94")) {
    throw new Error("Invalid SIP login response");
  }
  return { ok: normalized[2] === "1" };
};

export const parseStatusResponse = (raw) => {
  const normalized = clean(raw);
  if (!normalized.startsWith("98")) {
    throw new Error("Invalid SIP status response");
  }
  const fields = parseVariableFields(normalized);
  return {
    online: normalized[2] === "Y",
    checkinOk: normalized[3] === "Y",
    checkoutOk: normalized[4] === "Y",
    retriesAllowed: Number(getSingle(fields, "BX", "2")) || 2,
    timeoutPeriod: Number(getSingle(fields, "AP", "3000")) || 3000
  };
};

export const parsePatronInfoResponse = (raw) => {
  const normalized = clean(raw);
  if (!normalized.startsWith("64")) {
    throw new Error("Invalid SIP patron info response");
  }
  const fields = parseVariableFields(normalized);
  return {
    validPatron: getSingle(fields, "BL", "N") === "Y",
    patronId: getSingle(fields, "AA") || extractFieldValue(normalized, "AA"),
    institutionId: getSingle(fields, "AO") || extractFieldValue(normalized, "AO"),
    name: getSingle(fields, "AE"),
    email: getSingle(fields, "BE"),
    mobile: getSingle(fields, "BF"),
    fine: getSingle(fields, "BV", "0"),
    patronCategory: getSingle(fields, "PC") || extractFieldValue(normalized, "PC"),
    holdItemsCount: readFixedCount(normalized, 0),
    overdueItemsCount: readFixedCount(normalized, 1),
    fineItemsCount: readFixedCount(normalized, 3),
    chargedItemsCount: readFixedCount(normalized, 2),
    chargedItems: extractRepeatedFieldValues(normalized, "AU"),
    overdueItems: extractRepeatedFieldValues(normalized, "AT"),
    fineItems: extractRepeatedFieldValues(normalized, "AV"),
    screenMessage: getSingle(fields, "AF", "")
  };
};

export const parseItemInfoResponse = (raw) => {
  const normalized = clean(raw);
  if (!normalized.startsWith("18")) {
    throw new Error("Invalid SIP item info response");
  }
  const fields = parseVariableFields(normalized);
  const circulationStatus = parseCirculationStatus(normalized);
  const title = getSingle(fields, "AJ") || extractFieldValue(normalized, "AJ");
  const location = getSingle(fields, "AQ") || extractFieldValue(normalized, "AQ");
  const screenMessage = getSingle(fields, "AF") || extractFieldValue(normalized, "AF");
  return {
    circulationStatus,
    itemId: getSingle(fields, "AB") || extractFieldValue(normalized, "AB"),
    title,
    location,
    currentLocation: location,
    permanentLocation: getSingle(fields, "BG") || extractFieldValue(normalized, "BG"),
    mediaType: getSingle(fields, "CH") || getSingle(fields, "CK") || extractFieldValue(normalized, "CH"),
    owner: getSingle(fields, "PI") || getSingle(fields, "AO") || extractFieldValue(normalized, "PI"),
    patronId: getSingle(fields, "AA") || extractFieldValue(normalized, "AA"),
    feeAmount: getSingle(fields, "BV", "0"),
    feeType: getSingle(fields, "BH") || extractFieldValue(normalized, "BH"),
    dueDate: getSingle(fields, "AH") || extractFieldValue(normalized, "AH"),
    screenMessage,
    validItem: isKnownItemInfo({ circulationStatus, title, location })
  };
};

export const parseCheckoutResponse = (raw) => {
  const normalized = clean(raw);
  if (!normalized.startsWith("12")) {
    throw new Error("Invalid SIP checkout response");
  }
  const fields = parseVariableFields(normalized);
  return {
    ok: normalized[2] === "1",
    patronId: getSingle(fields, "AA"),
    itemId: getSingle(fields, "AB"),
    title: getSingle(fields, "AJ"),
    dueDate: getSingle(fields, "AH"),
    screenMessage: getSingle(fields, "AF", "")
  };
};

export const parseCheckinResponse = (raw) => {
  const normalized = clean(raw);
  if (!normalized.startsWith("10")) {
    throw new Error("Invalid SIP checkin response");
  }
  const fields = parseVariableFields(normalized);
  return {
    ok: normalized[2] === "1",
    itemId: getSingle(fields, "AB"),
    title: getSingle(fields, "AJ"),
    patronId: getSingle(fields, "AA"),
    hold: getSingle(fields, "CQ", "N"),
    fine: getSingle(fields, "BV", "0"),
    screenMessage: getSingle(fields, "AF", "")
  };
};

export const parseRenewResponse = (raw) => {
  const normalized = clean(raw);
  if (!normalized.startsWith("30")) {
    throw new Error("Invalid SIP renew response");
  }
  const fields = parseVariableFields(normalized);
  return {
    ok: normalized[2] === "1",
    patronId: getSingle(fields, "AA"),
    itemId: getSingle(fields, "AB"),
    dueDate: getSingle(fields, "AH"),
    title: getSingle(fields, "AJ"),
    screenMessage: getSingle(fields, "AF", "")
  };
};
