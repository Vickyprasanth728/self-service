import { buildPatronInfoMessage, buildPatronInfoSummary } from "../builders/sipBuilder.js";
import { extractRepeatedFieldValues, parsePatronInfoResponse } from "../parsers/sipParser.js";
import { formatDueDate } from "./patronLoanService.js";

/** Minimal patron info request — name/contact only, no item lists (fast path for dashboard). */
export const PATRON_PROFILE_SUMMARY = buildPatronInfoSummary({
  holdItems: false,
  overdueItems: false,
  chargedItems: false,
  fineItems: false,
  recallItems: false,
  unavailableHolds: false,
  feeItems: false
});

export const CHARGED_PATRON_INFO_SUMMARY = buildPatronInfoSummary({
  chargedItems: true,
  overdueItems: false
});
export const OVERDUE_PATRON_INFO_SUMMARY = buildPatronInfoSummary({
  overdueItems: true,
  chargedItems: false
});
export const FINE_PATRON_INFO_SUMMARY = buildPatronInfoSummary({
  fineItems: true,
  chargedItems: false,
  overdueItems: false
});

const DEFAULT_PAGE_SIZE = 10;

export const requestPatronInfo = async (send, options) => {
  const raw = await send(buildPatronInfoMessage(options));
  return { raw, parsed: parsePatronInfoResponse(raw) };
};

export const collectPatronCategoryIds = async (send, baseOptions, { totalCount, fieldTag }) => {
  if (!totalCount) {
    return [];
  }

  const collected = [];
  for (let start = 1; start <= totalCount; start += DEFAULT_PAGE_SIZE) {
    const end = Math.min(start + DEFAULT_PAGE_SIZE - 1, totalCount);
    const { raw } = await requestPatronInfo(send, {
      ...baseOptions,
      startItem: String(start),
      endItem: String(end)
    });
    const pageIds = extractRepeatedFieldValues(raw, fieldTag);
    if (!pageIds.length) {
      break;
    }
    for (const itemId of pageIds) {
      const key = String(itemId).trim();
      if (key && !collected.includes(key)) {
        collected.push(key);
      }
    }
    if (collected.length >= totalCount || pageIds.length < end - start + 1) {
      break;
    }
  }

  return collected;
};

export const buildPatronLoanItem = ({ itemId, itemInfo, fine = "0" }) => ({
  itemid: String(itemId),
  title: itemInfo?.title || "",
  duedate: formatDueDate(itemInfo?.dueDate || ""),
  fine: String(fine)
});

export const parseFineAmount = (line) => {
  const text = String(line).trim();
  const dated = text.match(/^(.+?)\s+(\d{4}-\d{2}-\d{2})\s+([\d.]+)$/);
  if (dated) {
    return { key: dated[1].trim().toLowerCase(), amount: dated[3] };
  }
  const plain = text.match(/^(.+?)\s+([\d.]+)$/);
  if (plain) {
    return { key: plain[1].trim().toLowerCase(), amount: plain[2] };
  }
  return null;
};

export const buildFineLookup = (fineLines) => {
  const map = new Map();
  for (const line of fineLines) {
    const parsed = parseFineAmount(line);
    if (parsed) {
      map.set(parsed.key, parsed.amount);
    }
  }
  return map;
};

export const resolveItemFine = (title, fineLookup) => {
  const normalized = String(title || "").trim().toLowerCase();
  if (!normalized || !fineLookup.size) {
    return "0";
  }
  if (fineLookup.has(normalized)) {
    return fineLookup.get(normalized);
  }
  for (const [key, amount] of fineLookup.entries()) {
    if (normalized.includes(key) || key.includes(normalized)) {
      return amount;
    }
  }
  return "0";
};

export const buildLoanedAndOverdueIds = (chargedIds, overdueIds) => {
  const loanedIds = [];
  const seen = new Set();
  for (const itemId of [...chargedIds, ...overdueIds]) {
    const key = String(itemId).trim();
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    loanedIds.push(key);
  }
  return {
    loanedIds,
    overdueIds: overdueIds.map((itemId) => String(itemId))
  };
};
