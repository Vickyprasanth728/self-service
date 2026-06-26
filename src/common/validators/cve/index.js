import { AppError } from "../../errors/AppError.js";
import { ERROR_CODES } from "../../errors/errorCodes.js";
import { crudValidationConfig } from "./crudValidationConfig.js";
import { commonValidationEngine } from "./validationEngine.js";
import { tableModelRegistry } from "./tableModelRegistry.js";

const immutableSystemFields = ["id", "createdat", "createdby"];

const ensureConfig = (tableName) => {
  const config = crudValidationConfig[tableName];
  if (!config) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `Validation config not defined for table '${tableName}'`
    });
  }
  return config;
};

export const validateInsertPayload = async ({ tableName, payload, transaction }) => {
  const config = ensureConfig(tableName);
  await commonValidationEngine.runInsertValidation({
    tableName,
    payload,
    config,
    transaction
  });
};

export const validateUpdatePayload = async ({ tableName, id, payload, transaction }) => {
  const blocked = immutableSystemFields.filter((field) => Object.prototype.hasOwnProperty.call(payload, field));
  if (blocked.length) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Immutable fields provided in update payload",
      errors: blocked.map((field) => ({ field, message: "Field cannot be updated" }))
    });
  }

  const config = ensureConfig(tableName);
  const model = tableModelRegistry[tableName];
  const existing = model ? await model.findByPk(id, { transaction }) : null;
  const validationPayload = existing ? { ...existing.toJSON(), ...payload } : payload;

  await commonValidationEngine.runUpdateValidation({
    tableName,
    id,
    payload: validationPayload,
    config,
    transaction
  });
};
