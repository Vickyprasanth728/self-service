import { UniqueConstraintError, ValidationError, DatabaseError } from "sequelize";
import multer from "multer";
import { AppError } from "../errors/AppError.js";
import { ERROR_CODES } from "../errors/errorCodes.js";
import { failureResponse } from "../response/apiResponse.js";
import { logger } from "../../config/logger.js";
import { isLicenseError } from "../../modules/license/utils/LicenseError.js";
import { licenseFailure } from "../../modules/license/utils/licenseResponse.js";

const buildUniqueConstraintResponse = (err) => {
  const fields = Object.keys(err.fields || {});
  const isComposite = fields.length > 1;

  return {
    statusCode: 409,
    code: ERROR_CODES.CONFLICT,
    message: isComposite ? "Composite unique validation failed" : `${fields[0] || "field"} already exists`,
    errors: fields.length
      ? fields.map((field) => ({
          field,
          message: isComposite ? "Combination already exists" : `${field} already exists`
        }))
      : (err.errors || []).map((item) => ({
          field: item.path,
          message: item.message
        }))
  };
};

export const errorHandler = (err, req, res, next) => {
  void next;

  if (isLicenseError(err)) {
    logger.warn("License error (global handler)", {
      path: req.originalUrl,
      method: req.method,
      code: err.code,
      message: err.message
    });
    return licenseFailure(res, err);
  }

  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE"
        ? "image must be at most 2MB"
        : err.message || "image upload failed";

    return failureResponse(res, {
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message,
      errors: [{ field: "image", message }]
    });
  }

  if (err instanceof UniqueConstraintError) {
    logger.warn("Sequelize unique constraint error", {
      path: req.originalUrl,
      method: req.method,
      message: err.message,
      fields: err.fields
    });
    return failureResponse(res, buildUniqueConstraintResponse(err));
  }

  if (err instanceof ValidationError) {
    logger.warn("Sequelize validation error", {
      path: req.originalUrl,
      method: req.method,
      message: err.message,
      errors: err.errors?.map((item) => ({ field: item.path, message: item.message }))
    });
    return failureResponse(res, {
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Database validation error",
      errors: err.errors.map((item) => ({
        field: item.path,
        message: item.message
      }))
    });
  }

  if (err instanceof AppError) {
    logger.error("Application error", {
      path: req.originalUrl,
      method: req.method,
      code: err.code,
      statusCode: err.statusCode,
      message: err.message,
      errors: err.errors
    });
    return failureResponse(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      errors: err.errors
    });
  }

  if (err instanceof DatabaseError) {
    const sqlMessage = err.parent?.sqlMessage || err.message;
    const errno = err.parent?.errno;
    logger.error("Database error", {
      path: req.originalUrl,
      method: req.method,
      errno,
      sqlMessage,
      sql: err.sql
    });

    const missingPasswordResetTable =
      typeof sqlMessage === "string" &&
      sqlMessage.toLowerCase().includes("passwordresettokens") &&
      (errno === 1146 || sqlMessage.toLowerCase().includes("doesn't exist"));

    const safeSqlMessage =
      typeof sqlMessage === "string" && sqlMessage.length < 300 ? sqlMessage : null;

    return failureResponse(res, {
      statusCode: missingPasswordResetTable ? 503 : 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: missingPasswordResetTable
        ? "Password reset is not available: database table passwordresettokens is missing. Run npm run db:migrate on this server’s database."
        : safeSqlMessage || "Internal server error",
      errors: []
    });
  }

  logger.error("Unhandled exception", {
    path: req.originalUrl,
    method: req.method,
    error: err.message,
    stack: err.stack,
    sqlMessage: err.parent?.sqlMessage
  });

  return failureResponse(res, {
    statusCode: 500,
    code: ERROR_CODES.INTERNAL_SERVER_ERROR,
    message: "Internal server error",
    errors: []
  });
};
