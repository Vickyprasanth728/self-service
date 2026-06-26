import Joi from "joi";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

const throwValidationError = (error) => {
  throw new AppError({
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
    message: error.details.map((item) => item.message).join(", ")
  });
};

const filterSchema = Joi.object({
  label_name: Joi.string().trim().max(255).required(),
  placeholder_name: Joi.string().trim().max(100).required(),
  filter_type: Joi.string()
    .trim()
    .valid("date", "date_range", "text", "dropdown", "number", "checkbox")
    .required(),
  is_required: Joi.boolean().optional(),
  default_value: Joi.string().allow("", null).optional(),
  display_order: Joi.number().integer().min(0).optional(),
  dropdown_query: Joi.string().allow("", null).optional(),
  dropdown_static_json: Joi.alternatives().try(Joi.array(), Joi.object()).allow(null).optional()
});

const reportBodySchema = Joi.object({
  report_code: Joi.string().trim().max(50).required(),
  report_name: Joi.string().trim().max(255).required(),
  sidebar_name: Joi.string().trim().max(255).required(),
  description: Joi.string().allow("", null).optional(),
  query_text: Joi.string().trim().min(10).required(),
  is_active: Joi.boolean().optional(),
  allow_pdf: Joi.boolean().optional(),
  allow_excel: Joi.boolean().optional(),
  sort_order: Joi.number().integer().min(0).optional(),
  filters: Joi.array().items(filterSchema).optional()
});

export const validateCreateReport = (body) => {
  const { error, value } = reportBodySchema.validate(body, { abortEarly: false, stripUnknown: true });
  if (error) {
    throwValidationError(error);
  }
  return value;
};

export const validateUpdateReport = (body) => {
  const { error, value } = reportBodySchema.fork(
    ["report_code", "report_name", "sidebar_name", "query_text"],
    (schema) => schema.optional()
  ).validate(body, { abortEarly: false, stripUnknown: true });
  if (error) {
    throwValidationError(error);
  }
  return value;
};

/** Root-level filter fields (common from Postman / frontend) merge into `filters`. */
const mergeExecuteFilters = (body = {}) => {
  if (!body || typeof body !== "object") {
    return body;
  }

  const RESERVED = new Set(["format", "pagination", "sort", "filters", "search"]);
  const nested =
    body.filters && typeof body.filters === "object" && body.filters !== null ? { ...body.filters } : {};

  const lifted = {};
  for (const [key, val] of Object.entries(body)) {
    if (RESERVED.has(key)) {
      continue;
    }
    lifted[key] = val;
  }

  return {
    format: body.format,
    pagination: body.pagination,
    sort: body.sort,
    search: body.search,
    filters: { ...lifted, ...nested }
  };
};

const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).optional(),
  pageSize: Joi.number().integer().min(1).max(500).optional()
}).optional();

const sortSchema = Joi.object({
  column: Joi.string().trim().optional(),
  direction: Joi.string().valid("asc", "desc").optional()
}).optional();

const mergeExportFilters = (body = {}) => {
  if (!body || typeof body !== "object") {
    return body;
  }

  const RESERVED = new Set(["format", "pagination", "sort", "filters", "search"]);
  const nested =
    body.filters && typeof body.filters === "object" && body.filters !== null ? { ...body.filters } : {};

  const lifted = {};
  for (const [key, val] of Object.entries(body)) {
    if (RESERVED.has(key)) {
      continue;
    }
    lifted[key] = val;
  }

  return {
    format: body.format,
    pagination: body.pagination,
    sort: body.sort,
    search: body.search,
    filters: { ...lifted, ...nested }
  };
};

export const validateExecuteReport = (body) => {
  const merged = mergeExecuteFilters(body ?? {});

  const schema = Joi.object({
    format: Joi.string().valid("pdf", "excel").optional(),
    filters: Joi.object().unknown(true).default({}),
    pagination: paginationSchema,
    sort: sortSchema,
    search: Joi.string().trim().max(255).allow("").optional()
  });

  const { error, value } = schema.validate(merged, { abortEarly: false, stripUnknown: true });
  if (error) {
    throwValidationError(error);
  }
  return value;
};

export const validateExportReport = (body) => {
  const merged = mergeExportFilters(body ?? {});

  const schema = Joi.object({
    format: Joi.string().valid("pdf", "excel").required(),
    filters: Joi.object().unknown(true).default({}),
    pagination: paginationSchema,
    sort: sortSchema,
    search: Joi.string().trim().max(255).allow("").optional()
  });

  const { error, value } = schema.validate(merged, { abortEarly: false, stripUnknown: true });
  if (error) {
    throwValidationError(error);
  }
  return value;
};
