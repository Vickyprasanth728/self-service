import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { roundMoney, sumAllocatedAmount } from "../utils/money.js";
import {
  calculateTotalOutstanding,
  getOverdueItems,
  lookupPatronFines
} from "./kohaFine.service.js";

const normalizePaymentItems = (items) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "items is required and must be a non-empty array"
    });
  }

  const seen = new Set();
  const normalized = [];

  for (const row of items) {
    const itemid = String(row?.itemid || "").trim();
    const amount = roundMoney(row?.amount);

    if (!itemid) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Each item must have a valid itemid"
      });
    }

    if (amount <= 0) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `Amount must be greater than 0 for item ${itemid}`
      });
    }

    if (seen.has(itemid)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `Duplicate itemid: ${itemid}`
      });
    }

    seen.add(itemid);
    normalized.push({ itemid, amount });
  }

  return normalized;
};

const buildOverdueFineMap = (overdueItems) => {
  const map = new Map();

  for (const item of overdueItems) {
    const itemid = String(item?.itemid || "").trim();
    const fine = roundMoney(item?.fine);

    if (itemid) {
      map.set(itemid, fine);
    }
  }

  return map;
};

const validateItemIdsAgainstKoha = (allocatedItems, fineByItemId) => {
  const invalidItemIds = allocatedItems
    .map((item) => item.itemid)
    .filter((itemid) => !fineByItemId.has(itemid));

  if (!invalidItemIds.length) {
    return;
  }

  const label =
    invalidItemIds.length === 1
      ? `Invalid itemid: ${invalidItemIds[0]}`
      : `Invalid itemids: ${invalidItemIds.join(", ")}`;

  throw new AppError({
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
    message: label,
    errors: invalidItemIds.map((itemid) => ({
      field: "items",
      itemid,
      message: `Invalid itemid: ${itemid}`
    }))
  });
};

/**
 * Frontend sends per-item amounts. Backend re-fetches Koha and validates:
 * - pay_amount === sum(items[].amount)
 * - each itemid exists in Koha overdue_items
 * - each amount <= Koha fine for that item
 *
 * QR uses pay_amount (single total). Koha update uses items breakdown.
 */
export const buildPaymentPlan = async ({ patronid, pay_amount, items }) => {
  const normalizedPatronId = String(patronid || "").trim();

  if (!normalizedPatronId) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "patronid is required"
    });
  }

  const allocatedItems = normalizePaymentItems(items);

  const kohaData = await lookupPatronFines(normalizedPatronId);
  const overdueItems = getOverdueItems(kohaData);
  const fineByItemId = buildOverdueFineMap(overdueItems);
  const totalOutstanding = roundMoney(calculateTotalOutstanding(overdueItems));

  if (totalOutstanding <= 0) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "No pending fine amount"
    });
  }

  // Each itemid must exist in Koha overdue_items for this patron
  validateItemIdsAgainstKoha(allocatedItems, fineByItemId);

  const itemsTotal = sumAllocatedAmount(allocatedItems);
  const totalAmount = roundMoney(pay_amount);

  if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid pay_amount"
    });
  }

  if (Math.abs(itemsTotal - totalAmount) > 0.01) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "pay_amount must match the sum of item amounts"
    });
  }

  if (totalAmount > totalOutstanding) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Amount exceeds pending fine"
    });
  }

  for (const item of allocatedItems) {
    const pendingFine = fineByItemId.get(item.itemid);

    if (item.amount > pendingFine) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `Amount for item ${item.itemid} exceeds pending fine of ${pendingFine}`
      });
    }

    if (pendingFine <= 0 && item.amount > 0) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `Invalid itemid: ${item.itemid} (no pending fine on this item)`
      });
    }
  }

  return {
    patronid: normalizedPatronId,
    pay_amount: totalAmount,
    total_amount: totalAmount,
    total_outstanding: totalOutstanding,
    items: allocatedItems,
    allocated_items: allocatedItems
  };
};
