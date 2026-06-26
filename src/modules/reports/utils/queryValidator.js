import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

const FORBIDDEN_KEYWORDS =
  /\b(INSERT|UPDATE|DELETE|DROP|ALTER|TRUNCATE|EXEC(?:UTE)?|CALL|UNION|INTO|OUTFILE|LOAD_FILE|INFORMATION_SCHEMA|XP_)\b/i;

const PLACEHOLDER_REGEX = /#([a-zA-Z_][a-zA-Z0-9_]*)#/g;

export const extractPlaceholders = (queryText) => {
  const names = [];
  const seen = new Set();
  let match = PLACEHOLDER_REGEX.exec(queryText);
  while (match) {
    if (!seen.has(match[1])) {
      seen.add(match[1]);
      names.push(match[1]);
    }
    match = PLACEHOLDER_REGEX.exec(queryText);
  }
  PLACEHOLDER_REGEX.lastIndex = 0;
  return names;
};

export const validateReportQuery = (queryText) => {
  const query = String(queryText ?? "").trim();
  if (!query) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Query text is required"
    });
  }

  if (!/^SELECT\b/i.test(query)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid query: only SELECT statements are allowed"
    });
  }

  if (FORBIDDEN_KEYWORDS.test(query)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid query: forbidden SQL keyword detected"
    });
  }

  if (/;/.test(query.replace(/'[^']*'/g, ""))) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid query: multiple statements are not allowed"
    });
  }

  if (/--|\/\*|\*\//.test(query)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid query: SQL comments are not allowed"
    });
  }

  return query;
};

export const buildParameterizedQuery = (queryText, filterValues = {}) => {
  const validatedQuery = validateReportQuery(queryText);
  const params = [];

  const sql = validatedQuery.replace(PLACEHOLDER_REGEX, (_, name) => {
    const rawValue = filterValues[name];
    if (rawValue === undefined || rawValue === null || String(rawValue).trim() === "") {
      params.push(null);
      return "?";
    }
    params.push(rawValue);
    return "?";
  });

  return { sql, params };
};

export const stripOrderBy = (sql) => {
  const match = sql.match(/\s+ORDER\s+BY[\s\S]*$/i);
  if (!match) {
    return sql;
  }
  return sql.slice(0, match.index).trim();
};
