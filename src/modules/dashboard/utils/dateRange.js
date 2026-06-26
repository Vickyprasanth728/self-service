import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

const IST_OFFSET_MINUTES = 330;
const SUPPORTED_PERIODS = new Set(["today", "yesterday", "last7days", "last30days", "custom"]);

const pad = (value) => String(value).padStart(2, "0");

const toIstParts = (date) => {
  const shifted = new Date(date.getTime() + IST_OFFSET_MINUTES * 60 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours()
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
      message: "Invalid date value"
    });
  }
  return parsed;
};

export const resolveDashboardDateRange = (query = {}) => {
  const period = String(query.period ?? query.range ?? "today").trim().toLowerCase();
  if (!SUPPORTED_PERIODS.has(period)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid period. Allowed values: today, yesterday, last7days, last30days, custom"
    });
  }

  const now = new Date();
  const today = toIstParts(now);

  if (period === "custom") {
    const from = parseDateInput(query.from ?? query.start_date ?? query.startDate);
    const to = parseDateInput(query.to ?? query.end_date ?? query.endDate, { endOfDay: true });
    if (!from || !to) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "from and to are required when period is custom"
      });
    }
    if (from.getTime() > to.getTime()) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "from must be earlier than or equal to to"
      });
    }
    return {
      period,
      from,
      to,
      granularity: "day"
    };
  }

  if (period === "today") {
    return {
      period,
      from: istDayStart(today.year, today.month, today.day),
      to: now,
      granularity: "hour"
    };
  }

  if (period === "yesterday") {
    const start = istDayStart(today.year, today.month, today.day);
    start.setTime(start.getTime() - 24 * 60 * 60 * 1000);
    const parts = toIstParts(start);
    return {
      period,
      from: istDayStart(parts.year, parts.month, parts.day),
      to: istDayEnd(parts.year, parts.month, parts.day),
      granularity: "hour"
    };
  }

  const days = period === "last7days" ? 7 : 30;
  const from = istDayStart(today.year, today.month, today.day);
  from.setTime(from.getTime() - (days - 1) * 24 * 60 * 60 * 1000);

  return {
    period,
    from,
    to: now,
    granularity: "day"
  };
};

export const formatHourLabel = (hour) => {
  const normalized = Number(hour);
  if (!Number.isInteger(normalized) || normalized < 0 || normalized > 23) {
    return "";
  }
  if (normalized === 0) {
    return "12am";
  }
  if (normalized < 12) {
    return `${normalized}am`;
  }
  if (normalized === 12) {
    return "12pm";
  }
  return `${normalized - 12}pm`;
};

export const formatDayLabel = (value) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  const parts = toIstParts(date);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
};

export const formatIstDateTime = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const parts = toIstParts(date);
  const shifted = new Date(date.getTime() + IST_OFFSET_MINUTES * 60 * 1000);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)} ${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}:${pad(shifted.getUTCSeconds())}`;
};

export const formatDashboardDueDate = (value) => {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : formatDayLabel(value);
  }

  const text = String(value).trim();
  if (!text) {
    return null;
  }

  const sipMatch = text.match(/^(\d{4})(\d{2})(\d{2})/);
  if (sipMatch) {
    const [, year, month, day] = sipMatch;
    return `${year}-${month}-${day}`;
  }

  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : formatDayLabel(parsed);
};
