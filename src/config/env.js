import dotenv from "dotenv";
import Joi from "joi";

dotenv.config();

const sanitizeString = (input) => String(input ?? "").trim().replace(/^['"]|['"]$/g, "");

const sanitizeDuration = (input, fallback) => {
  const value = sanitizeString(input);
  return /^(\d+)([smhd])$/i.test(value) ? value : fallback;
};

const schema = Joi.object({
  NODE_ENV: Joi.string()
    .valid("development", "test", "production")
    .default("development"),
  PORT: Joi.number().port().default(5014),
  DB_HOST: Joi.string().required(),
  DB_PORT: Joi.number().port().default(3306),
  DB_USER: Joi.string().required(),
  DB_PASSWORD: Joi.string().allow("").default(""),
  DB_DATABASE: Joi.string().required(),
  DB_POOL_MAX: Joi.number().integer().min(1).default(20),
  DB_POOL_MIN: Joi.number().integer().min(0).default(2),
  DB_POOL_ACQUIRE: Joi.number().integer().min(1000).default(60000),
  DB_POOL_IDLE: Joi.number().integer().min(1000).default(10000),
  CORS_ORIGINS: Joi.string().default("*"),
  LOG_LEVEL: Joi.string().valid("error", "warn", "info", "http", "debug").default("info"),
  LOG_DIR: Joi.string().trim().allow("").default("logs"),
  LOG_FILES_ENABLED: Joi.string().valid("true", "false", "1", "0", "yes", "no").insensitive().default("true"),
  LOG_RETENTION_MONTHS: Joi.number().integer().min(0).max(120).default(12),
  LOG_SLOW_REQUEST_MS: Joi.number().integer().min(100).default(3000),
  LOG_INCLUDE_IP: Joi.string().valid("true", "false", "1", "0", "yes", "no").insensitive().default("true"),
  ACCESS_TOKEN_SECRET: Joi.string().required(),
  ACCESS_TOKEN_EXPIRY: Joi.string().trim().empty("").default("15m"),
  REFRESH_TOKEN_SECRET: Joi.string().required(),
  REFRESH_TOKEN_EXPIRY: Joi.string().trim().empty("").default("7d"),
  LOGIN_RATE_LIMIT_WINDOW_MS: Joi.number().integer().min(1000).default(60000),
  LOGIN_RATE_LIMIT_MAX: Joi.number().integer().min(1).default(5),
  SMTP_HOST: Joi.string().allow("").default(""),
  SMTP_PORT: Joi.number().port().default(587),
  SMTP_MAIL: Joi.string().allow("").default(""),
  SMTP_PASSWORD: Joi.string().allow("").default(""),
  SMTP_SERVICE: Joi.string().allow("").default(""),
  APP_PUBLIC_URL: Joi.string().trim().allow("").default(""),
  PASSWORD_RESET_EXPIRY_MINUTES: Joi.number().integer().min(5).default(30),
  KOHA_TRANSACTION_API_BASE_URL: Joi.string().trim().allow("").empty("").default(""),
  KOHA_TRANSACTION_API_TIMEOUT_MS: Joi.number().integer().min(1000).default(15000),
  RAZORPAY_KEY_ID: Joi.string().trim().allow("").default(""),
  RAZORPAY_KEY_SECRET: Joi.string().trim().allow("").default(""),
  RAZORPAY_WEBHOOK_SECRET: Joi.string().trim().allow("").default(""),
  CENTRAL_ADMIN_API_URL: Joi.string().trim().allow("").default(
    "https://centraladmin.2cqr.in/rfid_admin/api/request/selfservice"
  ),
  CENTRAL_ADMIN_API_TIMEOUT_MS: Joi.number().integer().min(1000).default(15000),
  LMS_SESSION_IDLE_MS: Joi.number().integer().min(10000).default(120000),
  CENTRAL_ADMIN_SYNC_ASYNC: Joi.string()
    .valid("true", "false", "1", "0", "yes", "no")
    .insensitive()
    .default("true")
}).unknown();

const { value, error } = schema.validate(process.env, { abortEarly: false });

if (error) {
  throw new Error(`Environment validation error: ${error.message}`);
}

export const env = {
  nodeEnv: value.NODE_ENV,
  port: value.PORT,
  corsOrigins: value.CORS_ORIGINS.split(",").map((item) => item.trim()),
  logLevel: value.LOG_LEVEL,
  logging: {
    dir: String(value.LOG_DIR || "logs")
      .trim()
      .replace(/'/g, "") || "logs",
    filesEnabled:
      value.NODE_ENV !== "test" &&
      !["false", "0", "no"].includes(String(value.LOG_FILES_ENABLED || "true").toLowerCase()),
    retentionMonths: value.LOG_RETENTION_MONTHS,
    slowRequestMs: value.LOG_SLOW_REQUEST_MS,
    includeIp: !["false", "0", "no"].includes(String(value.LOG_INCLUDE_IP || "true").toLowerCase())
  },
  auth: {
    accessTokenSecret: sanitizeString(value.ACCESS_TOKEN_SECRET),
    accessTokenExpiry: sanitizeDuration(value.ACCESS_TOKEN_EXPIRY, "15m"),
    refreshTokenSecret: sanitizeString(value.REFRESH_TOKEN_SECRET),
    refreshTokenExpiry: sanitizeDuration(value.REFRESH_TOKEN_EXPIRY, "7d"),
    loginRateLimitWindowMs: value.LOGIN_RATE_LIMIT_WINDOW_MS,
    loginRateLimitMax: value.LOGIN_RATE_LIMIT_MAX,
    passwordResetExpiryMinutes: value.PASSWORD_RESET_EXPIRY_MINUTES
  },
  mail: {
    enabled: Boolean(String(value.SMTP_HOST || "").trim() && String(value.SMTP_MAIL || "").trim()),
    host: String(value.SMTP_HOST || "").replace(/'/g, ""),
    port: value.SMTP_PORT,
    secure: value.SMTP_PORT === 465,
    user: String(value.SMTP_MAIL || "").replace(/'/g, ""),
    password: String(value.SMTP_PASSWORD || "").replace(/'/g, ""),
    service: String(value.SMTP_SERVICE || "").replace(/'/g, ""),
    from: String(value.SMTP_MAIL || "").replace(/'/g, "")
  },
  app: {
    publicUrl: String(value.APP_PUBLIC_URL || "")
      .trim()
      .replace(/'/g, "")
      .replace(/\/$/, "")
  },
  koha: {
    transactionApiBaseUrl: String(value.KOHA_TRANSACTION_API_BASE_URL || "")
      .trim()
      .replace(/^['"]|['"]$/g, "")
      .replace(/\/$/, ""),
    transactionApiTimeoutMs: value.KOHA_TRANSACTION_API_TIMEOUT_MS
  },
  razorpay: {
    keyId: String(value.RAZORPAY_KEY_ID || "")
      .trim()
      .replace(/'/g, ""),
    keySecret: String(value.RAZORPAY_KEY_SECRET || "")
      .trim()
      .replace(/'/g, ""),
    webhookSecret: String(value.RAZORPAY_WEBHOOK_SECRET || "")
      .trim()
      .replace(/'/g, "")
  },
  centralAdmin: {
    apiUrl: String(value.CENTRAL_ADMIN_API_URL || "")
      .trim()
      .replace(/'/g, "")
      .replace(/\/$/, ""),
    timeoutMs: value.CENTRAL_ADMIN_API_TIMEOUT_MS,
    enabled: !["false", "0", "no"].includes(
      String(value.CENTRAL_ADMIN_API_ENABLED || "true").toLowerCase()
    ),
    syncAsync: !["false", "0", "no"].includes(
      String(value.CENTRAL_ADMIN_SYNC_ASYNC || "true").toLowerCase()
    )
  },
  lms: {
    sessionIdleMs: value.LMS_SESSION_IDLE_MS
  },
  db: {
    host: value.DB_HOST.replace(/'/g, ""),
    port: value.DB_PORT,
    user: value.DB_USER.replace(/'/g, ""),
    password: value.DB_PASSWORD.replace(/'/g, ""),
    database: value.DB_DATABASE.replace(/'/g, ""),
    pool: {
      max: value.DB_POOL_MAX,
      min: value.DB_POOL_MIN,
      acquire: value.DB_POOL_ACQUIRE,
      idle: value.DB_POOL_IDLE
    }
  }
};
