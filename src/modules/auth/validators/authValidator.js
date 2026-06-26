import Joi from "joi";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

const loginSchema = Joi.object({
  username: Joi.string().trim().min(3).max(150).required(),
  // password: Joi.string().min(6).max(255).required()
  password: Joi.string().max(255).required()
});

const refreshSchema = Joi.object({
  refreshtoken: Joi.string().required()
});

const logoutSchema = Joi.object({
  refreshtoken: Joi.string().required()
});

const forgotPasswordSchema = Joi.object({
  email: Joi.string().trim().email({ tlds: { allow: false } }).required()
});

const resetPasswordSchema = Joi.object({
  token: Joi.string().trim().min(32).max(128).required(),
  password: Joi.string().min(6).max(255).required()
});

const validate = (schema, payload) => {
  const { error, value } = schema.validate(payload, { abortEarly: false, stripUnknown: true });
  if (error) {
    const details = error.details.map((item) => ({
      field: item.path.join("."),
      message: item.message.replace(/"/g, "")
    }));
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: details[0]?.message || "Validation failed",
      errors: details
    });
  }
  return value;
};

export const validateLogin = (payload) => validate(loginSchema, payload);
export const validateRefresh = (payload) => validate(refreshSchema, payload);
export const validateLogout = (payload) => validate(logoutSchema, payload);
export const validateForgotPassword = (payload) => validate(forgotPasswordSchema, payload);
export const validateResetPassword = (payload) => validate(resetPasswordSchema, payload);
