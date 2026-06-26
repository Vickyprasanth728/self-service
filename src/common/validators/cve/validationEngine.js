import Ajv from "ajv";
import { Op } from "sequelize";
import { AppError } from "../../errors/AppError.js";
import { ERROR_CODES } from "../../errors/errorCodes.js";
import { tableModelRegistry } from "./tableModelRegistry.js";
import { validateDataType, validateValueForDataType } from "./typeValidators.js";
import { BusinessSetting } from "../../../models/index.js";
import { COMMUNICATION_TYPE_KEY } from "../../../integrations/lms/settings/lmsSettingKeys.js";
import {
  assertValidCommunicationType,
  assertValueInOptions
} from "../../../integrations/lms/settings/communicationType.js";

const ajv = new Ajv({ allErrors: true, strict: false });

const asJsonObject = (value) => {
  if (value !== null && typeof value === "object") {
    return value;
  }
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return null;
    }
  }
  return null;
};

const resolveValidationMessage = (fallback, errors = []) => {
  const messages = errors.map((error) => error?.message).filter(Boolean);
  if (!messages.length) {
    return fallback;
  }
  if (messages.length === 1) {
    return messages[0];
  }
  return messages.join(", ");
};

const toError = (message, errors = []) =>
  new AppError({
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
    message: resolveValidationMessage(message, errors),
    errors
  });

const ensureModel = (tableName) => {
  const model = tableModelRegistry[tableName];
  if (!model) {
    throw toError(`Unsupported table '${tableName}'`);
  }
  return model;
};

const nullableCompositeFields = new Set(["parent_id"]);

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class CommonValidationEngine {
  async validateFieldRules(payload, fieldRules = {}) {
    const errors = [];

    for (const [field, rule] of Object.entries(fieldRules)) {
      if (payload[field] === undefined || payload[field] === null) {
        continue;
      }

      const value = String(payload[field]).trim();
      if (!value) {
        continue;
      }

      if (rule.format === "email" && !EMAIL_PATTERN.test(value)) {
        errors.push({ field, message: "Invalid email format" });
      }

      if (rule.minLength !== undefined && value.length < rule.minLength) {
        errors.push({
          field,
          message: `${field} must be at least ${rule.minLength} characters`
        });
      }

      if (rule.maxLength !== undefined && value.length > rule.maxLength) {
        errors.push({
          field,
          message: `${field} must be at most ${rule.maxLength} characters`
        });
      }

      if (rule.pattern && !new RegExp(rule.pattern).test(value)) {
        errors.push({ field, message: `${field} format is invalid` });
      }
    }

    if (errors.length) {
      throw toError("Field validation failed", errors);
    }
  }

  async validateMandatory(payload, fields = []) {
    const missing = [];

    for (const field of fields) {
      const value = payload[field];
      if (value === undefined || value === null) {
        missing.push(field);
        continue;
      }
      if (typeof value === "string" && value.trim() === "") {
        missing.push(field);
      }
    }

    if (missing.length) {
      throw toError(
        "Mandatory field validation failed",
        missing.map((name) => ({ field: name, message: `${name} is required` }))
      );
    }
  }

  async validateDatatype(payload, datatypeConfig = {}) {
    const errors = [];
    for (const [field, type] of Object.entries(datatypeConfig)) {
      if (payload[field] === undefined || payload[field] === null) {
        continue;
      }
      const result = validateDataType(field, payload[field], type);
      if (!result.valid) {
        errors.push({ field, message: result.message });
      }
    }
    if (errors.length) {
      throw toError("Datatype validation failed", errors);
    }
  }

  async validateValueByDataType(payload) {
    if (payload.value === undefined || payload.value === null) {
      return;
    }

    const dataType = payload.data_type;
    if (!dataType) {
      throw toError("Datatype validation failed", [
        { field: "data_type", message: "data_type is required when value is provided" }
      ]);
    }

    const result = validateValueForDataType("value", payload.value, dataType);
    if (!result.valid) {
      throw toError(result.message, [{ field: "value", message: result.message }]);
    }
  }

  async validateValueByOptionsList(payload) {
    if (payload.value === undefined || payload.value === null || payload.value === "") {
      return;
    }
    if (payload.data_type !== "options") {
      return;
    }

    const check = assertValueInOptions(payload.value, payload.options, { field: "value" });
    if (!check.valid) {
      throw toError(check.message, [{ field: "value", message: check.message }]);
    }
  }

  async validateValueByBusinessSetting(payload, transaction) {
    if (payload.value === undefined || payload.value === null || payload.value === "") {
      return;
    }

    const businessId = payload.business_id ?? payload.businesssettings_id;
    if (!businessId) {
      return;
    }

    const setting = await BusinessSetting.findByPk(businessId, {
      attributes: ["name", "data_type", "options"],
      transaction
    });
    if (!setting) {
      return;
    }

    if (setting.name === COMMUNICATION_TYPE_KEY) {
      const check = assertValidCommunicationType(payload.value, {
        field: "communicationType"
      });
      if (check && !check.valid) {
        throw toError(check.message, [{ field: "value", message: check.message }]);
      }
      return;
    }

    if (setting.data_type === "options") {
      const check = assertValueInOptions(payload.value, setting.options, { field: "value" });
      if (!check.valid) {
        throw toError(check.message, [{ field: "value", message: check.message }]);
      }
      return;
    }

    const typeCheck = validateValueForDataType("value", payload.value, setting.data_type);
    if (!typeCheck.valid) {
      throw toError(typeCheck.message, [{ field: "value", message: typeCheck.message }]);
    }
  }

  async validateEnum(payload, enumConfig = {}) {
    const errors = [];
    for (const [field, allowed] of Object.entries(enumConfig)) {
      if (payload[field] === undefined || payload[field] === null) {
        continue;
      }
      if (!allowed.includes(payload[field])) {
        errors.push({
          field,
          message: `Invalid enum value '${payload[field]}'. Allowed: ${allowed.join(", ")}`
        });
      }
    }
    if (errors.length) {
      throw toError("Enum validation failed", errors);
    }
  }

  async validateUnique({ tableName, payload, uniqueFields = [], mode = "insert", currentId, transaction }) {
    if (!uniqueFields.length) {
      return;
    }
    const model = ensureModel(tableName);
    for (const field of uniqueFields) {
      if (payload[field] === undefined) {
        continue;
      }
      const where = { [field]: payload[field] };
      if (mode === "update" && currentId !== undefined) {
        where.id = { [Op.ne]: currentId };
      }
      const exists = await model.findOne({ where, transaction });
      if (exists) {
        throw new AppError({
          statusCode: 409,
          code: ERROR_CODES.CONFLICT,
          // message: `Unique validation failed for '${field}'`,
          message: `${field} already exists`,
          errors: [{ field, message: `${field} already exists` }]
        });
      }
    }
  }

  async validateCompositeUnique({ tableName, payload, compositeUnique = [], mode = "insert", currentId, transaction }) {
    const model = ensureModel(tableName);
    for (const group of compositeUnique) {
      const where = {};
      let skipGroup = false;

      for (const field of group) {
        const value = payload[field];
        if (value === undefined || value === null) {
          if (nullableCompositeFields.has(field)) {
            where[field] = { [Op.is]: null };
            continue;
          }
          skipGroup = true;
          break;
        }
        where[field] = value;
      }

      if (skipGroup) {
        continue;
      }

      if (mode === "update" && currentId !== undefined) {
        where.id = { [Op.ne]: currentId };
      }
      const exists = await model.findOne({ where, transaction });
      if (exists) {
        throw new AppError({
          statusCode: 409,
          code: ERROR_CODES.CONFLICT,
          message: `Composite unique validation failed`,
          errors: [{ field: group.join(","), message: `Combination already exists` }]
        });
      }
    }
  }

  async validateForeignKeys({ payload, foreignKeys = {}, transaction }) {
    const errors = [];
    for (const [field, target] of Object.entries(foreignKeys)) {
      if (payload[field] === undefined || payload[field] === null) {
        continue;
      }
      const targetModel = ensureModel(target.table);
      const values = target.isArray ? payload[field] : [payload[field]];

      if (target.isArray && !Array.isArray(payload[field])) {
        errors.push({
          field,
          message: `Foreign key '${field}' must be an array`
        });
        continue;
      }

      for (const value of values) {
        const found = await targetModel.findByPk(value, { transaction });
        if (!found) {
          errors.push({
            field,
            message:
              target.message ||
              `Foreign key '${field}' value '${value}' does not exist in ${target.table}`
          });
        }
      }
    }
    if (errors.length) {
      throw toError(errors[0]?.message || "Foreign key validation failed", errors);
    }
  }

  async validateCircularHierarchy({ tableName, id, parentId, parentField = "parent_id", transaction }) {
    if (!parentId) {
      return;
    }
    if (id && Number(id) === Number(parentId)) {
      throw toError("Circular hierarchy detected", [
        { field: parentField, message: "Parent cannot be same as self" }
      ]);
    }

    const model = ensureModel(tableName);
    const visited = new Set();
    let current = parentId;

    while (current) {
      if (visited.has(current) || (id && Number(current) === Number(id))) {
        throw toError("Circular hierarchy detected", [
          { field: parentField, message: "Circular reference detected" }
        ]);
      }
      visited.add(current);
      const parent = await model.findByPk(current, { transaction });
      if (!parent) {
        throw toError("Circular hierarchy detected", [
          { field: parentField, message: "Parent record does not exist" }
        ]);
      }
      current = parent[parentField];
    }
  }

  async validateJsonSchema(payload, jsonSchemaConfig = {}) {
    const errors = [];
    for (const [field, schema] of Object.entries(jsonSchemaConfig)) {
      if (payload[field] === undefined || payload[field] === null) {
        continue;
      }
      const parsed = asJsonObject(payload[field]);
      if (!parsed) {
        errors.push({ field, message: `${field} must be valid JSON` });
        continue;
      }
      const validate = ajv.compile(schema);
      const valid = validate(parsed);
      if (!valid) {
        errors.push({
          field,
          message: `JSON schema validation failed`,
          details: validate.errors
        });
      }
    }

    if (errors.length) {
      throw toError("JSON schema validation failed", errors);
    }
  }

  async runInsertValidation({ tableName, payload, config, transaction }) {
    await this.validateMandatory(payload, config.mandatory || []);
    await this.validateDatatype(payload, config.datatypes || {});
    await this.validateEnum(payload, config.enums || {});
    if (config.valueByDataType) {
      await this.validateValueByDataType(payload);
    }
    if (config.valueByOptionsList) {
      await this.validateValueByOptionsList(payload);
    }
    if (config.valueByBusinessSetting) {
      await this.validateValueByBusinessSetting(payload, transaction);
    }
    await this.validateFieldRules(payload, config.fieldRules || {});
    await this.validateUnique({
      tableName,
      payload,
      uniqueFields: config.unique || [],
      mode: "insert",
      transaction
    });
    await this.validateCompositeUnique({
      tableName,
      payload,
      compositeUnique: config.compositeUnique || [],
      mode: "insert",
      transaction
    });
    await this.validateForeignKeys({
      payload,
      foreignKeys: config.foreignKeys || {},
      transaction
    });
    if (config.circularHierarchy && payload[config.circularHierarchy.parentField] !== undefined) {
      await this.validateCircularHierarchy({
        tableName,
        id: payload.id,
        parentId: payload[config.circularHierarchy.parentField],
        parentField: config.circularHierarchy.parentField,
        transaction
      });
    }
    await this.validateJsonSchema(payload, config.jsonSchema || {});
  }

  async runUpdateValidation({ tableName, id, payload, config, transaction }) {
    await this.validateMandatory(payload, config.mandatory || []);
    await this.validateDatatype(payload, config.datatypes || {});
    await this.validateEnum(payload, config.enums || {});
    if (config.valueByDataType) {
      await this.validateValueByDataType(payload);
    }
    if (config.valueByOptionsList) {
      await this.validateValueByOptionsList(payload);
    }
    if (config.valueByBusinessSetting) {
      await this.validateValueByBusinessSetting(payload, transaction);
    }
    await this.validateFieldRules(payload, config.fieldRules || {});
    await this.validateUnique({
      tableName,
      payload,
      uniqueFields: config.unique || [],
      mode: "update",
      currentId: id,
      transaction
    });
    await this.validateCompositeUnique({
      tableName,
      payload,
      compositeUnique: config.compositeUnique || [],
      mode: "update",
      currentId: id,
      transaction
    });
    await this.validateForeignKeys({
      payload,
      foreignKeys: config.foreignKeys || {},
      transaction
    });
    if (config.circularHierarchy && payload[config.circularHierarchy.parentField] !== undefined) {
      await this.validateCircularHierarchy({
        tableName,
        id,
        parentId: payload[config.circularHierarchy.parentField],
        parentField: config.circularHierarchy.parentField,
        transaction
      });
    }
    await this.validateJsonSchema(payload, config.jsonSchema || {});
  }
}

export const commonValidationEngine = new CommonValidationEngine();
