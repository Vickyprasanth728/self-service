import { stripOrderBy } from "./queryValidator.js";

/**
 * Result columns searched when `search` is provided on execute/export.
 * Use SELECT aliases that match these names (operator_username = operator username).
 */
export const REPORT_SEARCH_COLUMNS = [
  "institute_name",
  "patronid",
  "title",
  "operator_username"
];

const escapeLike = (value) =>
  String(value)
    .replace(/\\/g, "\\\\")
    .replace(/%/g, "\\%")
    .replace(/_/g, "\\_");

/** Map inner-query ORDER BY expressions to outer (aliased) result columns. */
const mapOrderByForSearchWrapper = (orderExpression) =>
  String(orderExpression)
    .replace(/\bt\.createdat\b/gi, "transtime")
    .replace(/\bissue_tx\.createdat\b/gi, "issued_at")
    .replace(/\bissue_tx\.duedate\b/gi, "duedate")
    .replace(/\bu\.username\b/gi, "operator_username");

/**
 * Wraps a report SELECT with a text search across standard result columns.
 * Custom reports should expose these column names (or aliases) in the SELECT list.
 */
export const applyReportSearch = (sql, params, search) => {
  const term = String(search ?? "").trim();
  if (!term) {
    return { sql, params };
  }

  const likeValue = `%${escapeLike(term)}%`;
  const innerSql = stripOrderBy(sql);
  const orderMatch = sql.match(/\s+ORDER\s+BY\s+([\s\S]*)$/i);
  const orderByClause = orderMatch
    ? ` ORDER BY ${mapOrderByForSearchWrapper(orderMatch[1])}`
    : "";

  const conditions = REPORT_SEARCH_COLUMNS.map(
    (column) => `LOWER(COALESCE(CAST(report_data.\`${column}\` AS CHAR), '')) LIKE LOWER(?)`
  ).join(" OR ");

  const searchParams = REPORT_SEARCH_COLUMNS.map(() => likeValue);
  const wrappedSql = `SELECT * FROM (${innerSql}) AS report_data WHERE (${conditions})${orderByClause}`;

  return {
    sql: wrappedSql,
    params: [...params, ...searchParams]
  };
};
