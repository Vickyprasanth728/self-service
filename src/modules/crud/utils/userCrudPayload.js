import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { buildPublicUserImagePath } from "./userImageStorage.js";

const TRACKER_FIELDS = ["updates", "inserts", "deletes"];

const parseInstituteIds = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => Number(item)).filter((item) => Number.isInteger(item) && item > 0);
  }

  const text = String(value ?? "").trim();
  if (!text) {
    return [];
  }

  if (text.startsWith("[")) {
    const parsed = JSON.parse(text);
    if (!Array.isArray(parsed)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "institute_id must be an array"
      });
    }
    return parsed.map((item) => Number(item)).filter((item) => Number.isInteger(item) && item > 0);
  }

  return text
    .split(",")
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isInteger(item) && item > 0);
};

const parseJsonObject = (value, fieldName) => {
  if (value === undefined || value === null) {
    return {};
  }

  if (typeof value === "object" && !Array.isArray(value)) {
    return value;
  }

  const text = String(value).trim();
  if (!text) {
    return {};
  }

  try {
    const parsed = JSON.parse(text);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `${fieldName} must be a JSON object`
      });
    }
    return parsed;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `${fieldName} must be valid JSON`
    });
  }
};

const normalizeChangeSection = (section = {}) => {
  const normalized = { ...section };

  if (normalized.role_id !== undefined && normalized.role_id !== null && String(normalized.role_id).trim() !== "") {
    normalized.role_id = Number(normalized.role_id);
  }

  if (Object.prototype.hasOwnProperty.call(normalized, "institute_id")) {
    normalized.institute_id = parseInstituteIds(normalized.institute_id);
  }

  return normalized;
};

const hasChangeTrackerPayload = (body) =>
  TRACKER_FIELDS.some((field) => Object.prototype.hasOwnProperty.call(body, field));

export const parseUserCrudPayload = (req, _res, next) => {
  try {
    const body = { ...req.body };
    const trackerPayload = hasChangeTrackerPayload(body);

    if (trackerPayload) {
      body.updates = normalizeChangeSection(parseJsonObject(body.updates, "updates"));
      body.inserts = normalizeChangeSection(parseJsonObject(body.inserts, "inserts"));
      body.deletes = normalizeChangeSection(parseJsonObject(body.deletes, "deletes"));
    } else {
      if (body.role_id !== undefined && body.role_id !== null && String(body.role_id).trim() !== "") {
        body.role_id = Number(body.role_id);
      }

      if (body.institute_id !== undefined && body.institute_id !== null && String(body.institute_id).trim() !== "") {
        body.institute_id = parseInstituteIds(body.institute_id);
      }
    }

    if (req.file) {
      const image = buildPublicUserImagePath(req.file.filename);
      if (trackerPayload) {
        body.updates = {
          ...body.updates,
          image
        };
      } else {
        body.image = image;
      }
    }

    req.body = body;
    return next();
  } catch (error) {
    return next(error);
  }
};
