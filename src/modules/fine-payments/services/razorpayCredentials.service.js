import { Op } from "sequelize";
import {
  BusinessInstitute,
  BusinessSetting,
  Institute,
  Terminal
} from "../../../models/index.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { env } from "../../../config/env.js";

export const RAZORPAY_KEY_ID_SETTING = "RAZORPAY_KEY_ID";
export const RAZORPAY_KEY_SECRET_SETTING = "RAZORPAY_KEY_SECRET";

const toPositiveInt = (value, fieldName) => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `${fieldName} is required and must be a positive integer`
    });
  }
  return parsed;
};

/**
 * Prefer settings under the "Razorpay" parent group when duplicate names exist
 * (legacy "Env" group also has RAZORPAY_* keys in some databases).
 */
const pickPreferredValue = (rows, settingName) => {
  const matches = rows.filter((row) => row.name === settingName);
  if (!matches.length) {
    return "";
  }

  const preferred = matches.find(
    (row) =>
      String(row.parent_name || "").toLowerCase() === "razorpay" &&
      String(row.value || "").trim()
  );
  if (preferred) {
    return String(preferred.value).trim();
  }

  const withValue = matches.find((row) => String(row.value || "").trim());
  if (withValue) {
    return String(withValue.value).trim();
  }

  return String(matches[0].value || "").trim();
};

export const resolveInstituteTerminalIds = ({ institute_id, terminal_id }) => ({
  instituteId: toPositiveInt(institute_id, "institute_id"),
  terminalId: toPositiveInt(terminal_id, "terminal_id")
});

export const assertInstituteTerminalExist = async ({ instituteId, terminalId }) => {
  const institute = await Institute.findOne({
    where: { id: instituteId, status: true },
    attributes: ["id"]
  });

  if (!institute) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Institute not found"
    });
  }

  const terminal = await Terminal.findOne({
    where: { id: terminalId, institute_id: instituteId, status: true },
    attributes: ["id"]
  });

  if (!terminal) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Terminal not found for the given institute_id"
    });
  }
};

/**
 * Load Razorpay API credentials from businessinstitute for institute + terminal.
 */
export const loadRazorpayCredentials = async ({ instituteId, terminalId }) => {
  const settings = await BusinessSetting.findAll({
    where: {
      status: true,
      name: { [Op.in]: [RAZORPAY_KEY_ID_SETTING, RAZORPAY_KEY_SECRET_SETTING] }
    },
    attributes: ["id", "name", "parent_id", "value"]
  });

  const settingIds = settings.map((row) => Number(row.id));
  if (!settingIds.length) {
    throw new AppError({
      statusCode: 503,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message:
        "Razorpay settings are not defined in businesssettings. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET."
    });
  }

  const overrides = await BusinessInstitute.findAll({
    where: {
      institute_id: instituteId,
      terminal_id: terminalId,
      business_id: { [Op.in]: settingIds }
    },
    attributes: ["business_id", "value"]
  });

  const overrideByBusinessId = new Map(
    overrides.map((row) => [Number(row.business_id), row.value])
  );

  const parentIds = [
    ...new Set(settings.map((row) => row.parent_id).filter((id) => id != null))
  ];
  const parents = parentIds.length
    ? await BusinessSetting.findAll({
        where: { id: { [Op.in]: parentIds } },
        attributes: ["id", "name"]
      })
    : [];
  const parentNameById = new Map(parents.map((row) => [Number(row.id), row.name]));

  // Secrets must come from businessinstitute for this institute+terminal (no global default fallback).
  const resolvedRows = settings
    .filter((row) => overrideByBusinessId.has(Number(row.id)))
    .map((row) => ({
      name: row.name,
      value: overrideByBusinessId.get(Number(row.id)),
      parent_name: parentNameById.get(Number(row.parent_id)) || ""
    }));

  const keyId = pickPreferredValue(resolvedRows, RAZORPAY_KEY_ID_SETTING);
  const keySecret = pickPreferredValue(resolvedRows, RAZORPAY_KEY_SECRET_SETTING);

  if (!keyId || !keySecret) {
    throw new AppError({
      statusCode: 503,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message:
        "Razorpay credentials are not configured for this institute_id and terminal_id in businessinstitute."
    });
  }

  return {
    keyId,
    keySecret,
    instituteId,
    terminalId
  };
};

/**
 * Resolve credentials for create-qr (requires institute + terminal).
 */
export const resolveRazorpayCredentialsForRequest = async ({
  institute_id,
  terminal_id
}) => {
  const { instituteId, terminalId } = resolveInstituteTerminalIds({
    institute_id,
    terminal_id
  });
  await assertInstituteTerminalExist({ instituteId, terminalId });
  return loadRazorpayCredentials({ instituteId, terminalId });
};

/**
 * Resolve credentials for status/webhook using stored payment institute/terminal.
 * Falls back to env credentials for legacy finepayment rows without institute/terminal.
 */
export const resolveRazorpayCredentialsForPayment = async (transaction) => {
  const instituteId = Number(transaction?.institute_id);
  const terminalId = Number(transaction?.terminal_id);

  if (
    Number.isInteger(instituteId) &&
    instituteId > 0 &&
    Number.isInteger(terminalId) &&
    terminalId > 0
  ) {
    return loadRazorpayCredentials({ instituteId, terminalId });
  }

  const keyId = String(env.razorpay.keyId || "").trim();
  const keySecret = String(env.razorpay.keySecret || "").trim();

  if (!keyId || !keySecret) {
    throw new AppError({
      statusCode: 503,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message:
        "Razorpay credentials missing for this payment. Provide institute/terminal on create-qr, or set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in environment."
    });
  }

  return { keyId, keySecret, instituteId: null, terminalId: null };
};
