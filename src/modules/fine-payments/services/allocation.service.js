/**
 * FIFO allocation of payment amount across overdue fine items.
 * @param {Array<{ itemid: string, fine: number|string }>} overdueItems
 * @param {number} payAmount
 * @returns {Array<{ itemid: string, amount: number }>}
 */
import { roundMoney } from "../utils/money.js";

export const allocatePayment = (overdueItems, payAmount) => {
  let remaining = roundMoney(payAmount);
  const allocated = [];

  for (const item of overdueItems) {
    if (remaining <= 0) {
      break;
    }

    const itemid = String(item?.itemid || "").trim();
    const fine = roundMoney(item?.fine);

    if (!itemid || fine <= 0) {
      continue;
    }

    if (remaining >= fine) {
      allocated.push({ itemid, amount: fine });
      remaining = roundMoney(remaining - fine);
    } else {
      allocated.push({ itemid, amount: remaining });
      remaining = 0;
    }
  }

  return allocated;
};
