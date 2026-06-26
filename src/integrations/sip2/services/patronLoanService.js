export const mergeUniqueItemIds = (...lists) => {
  const ids = [];
  const seen = new Set();
  for (const list of lists) {
    for (const itemId of list) {
      const key = String(itemId).trim();
      if (!key || seen.has(key)) {
        continue;
      }
      seen.add(key);
      ids.push(key);
    }
  }
  return ids;
};

const parseDueDate = (value) => {
  if (!value) {
    return null;
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const text = String(value).trim();
  if (!text) {
    return null;
  }

  const sipMatch = text.match(/^(\d{4})(\d{2})(\d{2})\s+(\d{2})(\d{2})(\d{2})$/);
  if (sipMatch) {
    const [, year, month, day, hour, minute, second] = sipMatch;
    const parsed = new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second)
    );
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

export const isOverdueDueDate = (value, now = new Date()) => {
  const dueDate = parseDueDate(value);
  return Boolean(dueDate && dueDate < now);
};

export const formatDueDate = (value) => {
  if (!value) {
    return "";
  }
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? "" : value.toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  const sipMatch = text.match(/^(\d{4})(\d{2})(\d{2})/);
  if (sipMatch) {
    const [, year, month, day] = sipMatch;
    return `${year}-${month}-${day}`;
  }
  const parsed = parseDueDate(text);
  return parsed ? parsed.toISOString().slice(0, 10) : text;
};
