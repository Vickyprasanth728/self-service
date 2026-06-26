const isIsoDateString = (value) =>
  typeof value === "string" &&
  !Number.isNaN(Date.parse(value)) &&
  /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(value);

const validators = {
  string: (value) => typeof value === "string",
  number: (value) => typeof value === "number" && !Number.isNaN(value),
  boolean: (value) => typeof value === "boolean",
  array: (value) => Array.isArray(value),
  json: (value) => {
    if (typeof value === "object" && value !== null) {
      return true;
    }
    if (typeof value !== "string") {
      return false;
    }
    try {
      JSON.parse(value);
      return true;
    } catch {
      return false;
    }
  },
  date: (value) => value instanceof Date || isIsoDateString(value)
};

const isNumericString = (value) => {
  if (typeof value !== "string" || value.trim() === "") {
    return false;
  }
  const parsed = Number(value);
  return !Number.isNaN(parsed);
};

const isBooleanLike = (value) => {
  if (typeof value === "boolean") {
    return true;
  }
  if (typeof value === "number") {
    return value === 0 || value === 1;
  }
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return ["true", "false", "0", "1"].includes(normalized);
  }
  return false;
};

export const validateValueForDataType = (fieldName, value, dataType) => {
  if (value === undefined || value === null) {
    return { valid: true };
  }

  switch (dataType) {
    case "number":
      if (typeof value === "number" && !Number.isNaN(value)) {
        return { valid: true };
      }
      if (isNumericString(value)) {
        return { valid: true };
      }
      return { valid: false, message: `Field '${fieldName}' must be a valid number` };

    case "boolean":
      if (isBooleanLike(value)) {
        return { valid: true };
      }
      return { valid: false, message: `Field '${fieldName}' must be a valid boolean` };

    case "json":
      return validateDataType(fieldName, value, "json");

    case "string":
    case "options":
      if (typeof value === "string") {
        return { valid: true };
      }
      return { valid: false, message: `Field '${fieldName}' must be a string` };

    default:
      return { valid: false, message: `Unsupported data_type '${dataType}' for ${fieldName}` };
  }
};

export const validateDataType = (fieldName, value, expectedType) => {
  const check = validators[expectedType];
  if (!check) {
    return { valid: false, message: `Unsupported datatype '${expectedType}' for ${fieldName}` };
  }
  if (!check(value)) {
    return { valid: false, message: `Field '${fieldName}' must be of type '${expectedType}'` };
  }
  return { valid: true };
};
