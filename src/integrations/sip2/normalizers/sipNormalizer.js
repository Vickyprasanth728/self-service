import { formatDueDate } from "../services/patronLoanService.js";

const CIRCULATION_STATUS_LABELS = {
  "01": "Other",
  "02": "Other",
  "03": "Available",
  "04": "Charged",
  "05": "Charged",
  "06": "Charged",
  "07": "Charged",
  "08": "In process",
  "09": "On hold",
  "10": "On hold",
  "11": "In transit",
  "12": "Claimed returned",
  "13": "Lost"
};

const mapCirculationStatus = (value) => {
  const code = String(value ?? "").trim();
  if (!code) {
    return "Unknown";
  }
  return CIRCULATION_STATUS_LABELS[code] || "Other";
};

const toFeeAmount = (value) => {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? amount : 0;
};

const PATRON_CATEGORY_LABELS = {
  S: "Student",
  P: "Public",
  F: "Faculty",
  T: "Teacher",
  ST: "Student"
};

export const mapPatronCategory = (value) => {
  const code = String(value ?? "").trim();
  if (!code) {
    return "";
  }
  const normalized = code.toUpperCase();
  return PATRON_CATEGORY_LABELS[normalized] || code;
};

const resolveFeeType = (feeType) => String(feeType ?? "").trim();

export const normalizeBookDetails = (parsed, fallbackBarcode = "") => {
  if (!parsed.validItem) {
    const message = parsed.screenMessage?.trim() || "Item not found";
    return {
      status: false,
      message
    };
  }

  const feeAmount = toFeeAmount(parsed.feeAmount);

  return {
    status: true,
    data: {
      barcode: String(parsed.itemId || fallbackBarcode || ""),
      title: parsed.title || "",
      circulationStatus: mapCirculationStatus(parsed.circulationStatus),
      dueDate: formatDueDate(parsed.dueDate) || "",
      feeAmount,
      feeType: resolveFeeType(parsed.feeType),
      mediaType: parsed.mediaType || "Book",
      owner: parsed.owner || mapPatronCategory(parsed.patronCategory) || "",
      currentLocation: parsed.currentLocation || parsed.location || "",
      permanentLocation: parsed.permanentLocation || ""
    }
  };
};

export const normalizeLookupUser = (parsed) => {
  if (!parsed.validPatron) {
    return { status: false, message: parsed.screenMessage?.trim() || "Invalid cardnumber" };
  }
  return {
    status: true,
    message: "",
    patronid: parsed.patronId,
    name: parsed.name,
    department: "",
    email: parsed.email,
    mobile: parsed.mobile,
    photo: null,
    fine: parsed.fine,
    limit: "0",
    loaneditemscount: String(parsed.chargedItems.length),
    loaneditems: parsed.chargedItems.map((item) => ({ itemid: item, title: "", duedate: "", fine: "0" })),
    overdueitemscount: String(parsed.overdueItems.length),
    overdueitems: parsed.overdueItems.map((item) => ({ itemid: item, title: "", duedate: "", fine: "0" }))
  };
};

export const normalizeLookupItem = (parsed) => {
  if (!parsed.validItem) {
    const message = parsed.screenMessage?.trim() || "Item not found";
    return {
      status: false,
      message,
      itemid: parsed.itemId,
      title: message
    };
  }
  return {
    status: true,
    message: "",
    itemid: parsed.itemId,
    title: parsed.title
  };
};

export const normalizeCheckoutBulk = (patronId, rows) => ({
  status: true,
  message: "",
  patronid: patronId,
  results: rows.map((row) =>
    row.ok
      ? {
          itemid: row.itemId,
          status: "SUCCESS",
          title: row.title || "",
          duedate: formatDueDate(row.dueDate) || ""
        }
      : {
          itemid: row.itemId,
          status: "FAIL",
          title: row.title || "",
          duedate: formatDueDate(row.dueDate) || "",
          remarks: row.screenMessage || "Checkout failed"
        }
  )
});

export const normalizeCheckinBulk = (rows) => ({
  status: true,
  message: "",
  patronid: rows.find((row) => row.patronId)?.patronId ?? "",
  results: rows.map((row) =>
    row.ok
      ? {
          itemid: row.itemId,
          status: "SUCCESS",
          title: row.title,
          fine: row.fine,
          hold: row.hold
        }
      : {
          itemid: row.itemId,
          status: "FAIL",
          title: row.title,
          remarks: row.screenMessage || "Checkin failed"
        }
  )
});

export const normalizeRenewBulk = (patronId, rows) => ({
  status: true,
  message: "",
  patronid: patronId,
  results: rows.map((row) =>
    row.ok
      ? {
          itemid: row.itemId,
          status: "SUCCESS",
          title: row.title || "",
          duedate: formatDueDate(row.dueDate) || ""
        }
      : {
          itemid: row.itemId,
          status: "FAIL",
          title: row.title || "",
          duedate: formatDueDate(row.dueDate) || "",
          remarks: row.screenMessage || "Renew failed"
        }
  )
});
