import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

const IST_OFFSET_MINUTES = 330;

const VALID_TRANSACTION_STATUSES = new Set(["issue", "return", "renew", "fail"]);

const pad = (value) => String(value).padStart(2, "0");

const toIstParts = (date) => {
  const shifted = new Date(date.getTime() + IST_OFFSET_MINUTES * 60 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate()
  };
};

const istDayStart = (year, month, day) =>
  new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0) - IST_OFFSET_MINUTES * 60 * 1000);

const istDayEnd = (year, month, day) =>
  new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999) - IST_OFFSET_MINUTES * 60 * 1000);

const parseDateInput = (value, { endOfDay = false } = {}) => {
  const text = String(value ?? "").trim();
  if (!text) {
    return null;
  }

  const dateOnly = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) {
    const [, year, month, day] = dateOnly.map(Number);
    return endOfDay ? istDayEnd(year, month, day) : istDayStart(year, month, day);
  }

  const parsed = new Date(text);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `Invalid date value: ${text}`
    });
  }
  return parsed;
};

const formatDateTime = (date) => {
  const parts = toIstParts(date);
  const shifted = new Date(date.getTime() + IST_OFFSET_MINUTES * 60 * 1000);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)} ${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}`;
};

const normalizeOptionalText = (value) => {
  if (value === undefined || value === null) {
    return null;
  }
  const text = String(value).trim();
  return text === "" ? null : text;
};

const normalizeOptionalNumber = (value) => {
  const text = normalizeOptionalText(value);
  if (text === null) {
    return null;
  }
  const parsed = Number(text);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "terminalId must be a positive integer"
    });
  }
  return parsed;
};

const normalizeTransactionStatus = (value) => {
  const text = normalizeOptionalText(value);
  if (text === null) {
    return null;
  }
  const normalized = text.toLowerCase();
  if (!VALID_TRANSACTION_STATUSES.has(normalized)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "status must be one of: issue, return, renew, fail"
    });
  }
  return normalized;
};

const resolveTransactionStatus = (resolved, reportFilters = []) => {
  const statusFilter = reportFilters.find((filter) => filter.placeholder_name === "status");
  if (!statusFilter) {
    return;
  }

  const raw = resolved.status;
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    if (statusFilter.default_value) {
      resolved.status = normalizeTransactionStatus(statusFilter.default_value);
    }
    return;
  }

  resolved.status = normalizeTransactionStatus(raw);
};

/** Map legacy / alternate JSON keys to report placeholder names. */
export const normalizeReportFilterKeys = (filters = {}) => {
  const input = filters && typeof filters === "object" ? { ...filters } : {};

  const takeFirst = (...keys) => {
    for (const key of keys) {
      if (input[key] !== undefined && input[key] !== null && String(input[key]).trim() !== "") {
        return input[key];
      }
    }
    for (const key of keys) {
      if (input[key] !== undefined) {
        return input[key];
      }
    }
    return undefined;
  };

  const instituteId = takeFirst("instituteId", "institute_id", "insid");
  const terminalId = takeFirst("terminalId", "terminal_id", "terminalid");

  return {
    ...input,
    ...(instituteId !== undefined ? { instituteId } : {}),
    ...(terminalId !== undefined ? { terminalId } : {}),
    ...(input.fromDate === undefined
      ? {
          fromDate: takeFirst("fromDate", "from", "start_date", "startDate")
        }
      : {}),
    ...(input.toDate === undefined
      ? {
          toDate: takeFirst("toDate", "to", "end_date", "endDate")
        }
      : {}),
    ...(input.asOfDate === undefined
      ? {
          // Overdue snapshot: allow same payload as issue/return (toDate → end-of-range "as of")
          asOfDate: takeFirst(
            "asOfDate",
            "as_of_date",
            "as_of",
            "toDate",
            "to",
            "end_date",
            "endDate",
            "fromDate",
            "from",
            "start_date",
            "startDate"
          )
        }
      : {}),
    ...(input.cardid === undefined
      ? {
          cardid: takeFirst("cardid", "patronid", "card_id")
        }
      : {}),
    ...(input.bookid === undefined ? { bookid: takeFirst("bookid", "itemid", "book_id") } : {}),
    ...(input.username === undefined
      ? { username: takeFirst("username", "operator_username") }
      : {})
  };
};

export const resolveReportFilterValues = (filters = {}, reportFilters = []) => {
  const resolved = normalizeReportFilterKeys(filters);

  for (const filter of reportFilters) {
    const key = filter.placeholder_name;
    if (resolved[key] === undefined && filter.default_value) {
      resolved[key] = filter.default_value;
    }

    if (filter.is_required) {
      const value = resolved[key];
      if (value === undefined || value === null || String(value).trim() === "") {
        throw new AppError({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
          message: `${filter.label_name} is required (use filters.${filter.placeholder_name} in POST body)`
        });
      }
    }
  }

  if (resolved.instituteId !== undefined && resolved.instituteId !== null) {
    const instituteId = Number(resolved.instituteId);
    if (!Number.isInteger(instituteId) || instituteId < 1) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "instituteId is invalid"
      });
    }
    resolved.instituteId = instituteId;
  }

  if (resolved.fromDate) {
    resolved.fromDate = parseDateInput(resolved.fromDate, { endOfDay: false });
  }
  if (resolved.toDate) {
    resolved.toDate = parseDateInput(resolved.toDate, { endOfDay: true });
  }
  if (resolved.asOfDate) {
    resolved.asOfDate = parseDateInput(resolved.asOfDate, { endOfDay: true });
  }

  if (resolved.fromDate && resolved.toDate && resolved.fromDate.getTime() > resolved.toDate.getTime()) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "fromDate must be earlier than or equal to toDate"
    });
  }

  resolved.terminalId = normalizeOptionalNumber(resolved.terminalId);
  resolved.cardid = normalizeOptionalText(resolved.cardid);
  resolved.bookid = normalizeOptionalText(resolved.bookid);
  resolved.username = normalizeOptionalText(resolved.username);
  resolveTransactionStatus(resolved, reportFilters);

  return resolved;
};

export const formatAppliedFilters = (filters = {}) => {
  const applied = {};
  Object.entries(filters).forEach(([key, value]) => {
    if (value instanceof Date) {
      applied[key] = formatDateTime(value);
      return;
    }
    applied[key] = value;
  });
  return applied;
};

const COLUMN_LABEL_OVERRIDES = {
  id: "ID",
  institute_id: "Institute ID",
  institute_name: "Institute",
  terminal_id: "Terminal ID",
  terminal_name: "Terminal",
  itemid: "Item ID",
  patronid: "Patron ID",
  operator_username: "Operator",
  transtime: "Transaction Time",
  createdat: "Created At",
  duedate: "Due Date"
};

const humanizeColumnKey = (key) => {
  if (COLUMN_LABEL_OVERRIDES[key]) {
    return COLUMN_LABEL_OVERRIDES[key];
  }
  return key
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
};

export const buildColumnMetadata = (rows = []) => {
  if (!rows.length) {
    return [];
  }
  return Object.keys(rows[0]).map((key) => ({
    key,
    label: humanizeColumnKey(key)
  }));
};
