import { roundMoney } from "../utils/money.js";

const formatFineString = (value) => {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "0";
  }

  if (Number.isInteger(amount)) {
    return String(amount);
  }

  return String(parseFloat(amount.toFixed(2)));
};

const toFineNumber = (value) => roundMoney(value);

const readItemFine = (item) => toFineNumber(item?.fine ?? item?.Fine ?? item?.fine_amount ?? 0);

const formatDateDue = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const raw = String(value).trim();

  if (!raw) {
    return null;
  }

  const parsed = new Date(raw);

  if (Number.isNaN(parsed.getTime())) {
    return raw;
  }

  return parsed.toISOString().slice(0, 10);
};

const normalizeLoanedItem = (item) => ({
  itemid: String(item?.itemid || "").trim(),
  title: String(item?.title || "").trim(),
  date_due: formatDateDue(item?.date_due ?? item?.dateDue),
  fine: readItemFine(item)
});

const normalizeOverdueItem = (item) => ({
  itemid: String(item?.itemid || "").trim(),
  title: String(item?.title || "").trim(),
  date_due: formatDateDue(item?.date_due ?? item?.dateDue),
  fine: readItemFine(item)
});

/**
 * Shapes Koha lookup response for React fine-payment UI.
 */
export const normalizeFineDetailsResponse = (kohaData) => {
  const user = kohaData?.user || {};
  const loanedItems = Array.isArray(kohaData?.loaned_items) ? kohaData.loaned_items : [];
  const overdueItems = Array.isArray(kohaData?.overdue_items) ? kohaData.overdue_items : [];

  const normalizedLoaned = loanedItems.map(normalizeLoanedItem).filter((item) => item.itemid);
  const normalizedOverdue = overdueItems.map(normalizeOverdueItem).filter((item) => item.itemid);

  const totalOutstanding = normalizedOverdue.reduce((sum, item) => sum + item.fine, 0);

  return {
    user: {
      patronid: String(user.patronid || "").trim(),
      fine: formatFineString(user.fine)
    },
    loaned_items: normalizedLoaned,
    overdue_items: normalizedOverdue,
    total_outstanding: roundMoney(totalOutstanding)
  };
};
