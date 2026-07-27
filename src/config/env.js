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
  DB_HOST1: Joi.string().allow("").default(""),
  DB_PORT1: Joi.number().port().default(3306),
  DB_USER1: Joi.string().allow("").default(""),
  DB_PASSWORD1: Joi.string().allow("").default(""),
  DB_DATABASE1: Joi.string().allow("").default(""),
  DB_POOL_MAX1: Joi.number().integer().min(1).default(10),
  DB_POOL_MIN1: Joi.number().integer().min(0).default(0),
  DB_POOL_ACQUIRE1: Joi.number().integer().min(1000).default(60000),
  DB_POOL_IDLE1: Joi.number().integer().min(1000).default(10000),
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
    .default("true"),
  ACTIVATION_SERVER_BASE_URL: Joi.string().trim().allow("").default(""),
  ACTIVATION_SERVER_CHECK_STATUS_API: Joi.string().trim().allow("").default("/api/license/status"),
  ACTIVATION_SERVER_REQUEST_API: Joi.string().trim().allow("").default("/api/license/web/request"),
  ACTIVATION_SERVER_INTERNAL_KEY: Joi.string().trim().allow("").default(""),
  ACTIVATION_SERVER_TIMEOUT_MS: Joi.number().integer().min(1000).default(15000),
  ACTIVATION_SERVER_DEFAULT_DURATION: Joi.number().integer().min(1).default(1),
  ACTIVATION_SERVER_DEFAULT_DURATION_TYPE: Joi.string().trim().allow("").default("YEAR"),
  ACTIVATION_SERVER_AUTO_PROVISION_CLIENT: Joi.string()
    .valid("true", "false", "1", "0", "yes", "no")
    .insensitive()
    .default("false"),
  ACTIVATION_SERVER_USERNAME: Joi.string().trim().allow("").default(""),
  ACTIVATION_SERVER_PASSWORD: Joi.string().trim().allow("").default(""),
  ACTIVATION_SERVER_LOGIN_API: Joi.string().trim().allow("").default("/api/auth/login"),
  ACTIVATION_SERVER_API_KEY: Joi.string().trim().allow("").default(""),
  ACTIVATION_SERVER_AUTH_HEADER: Joi.string().trim().allow("").default("Authorization"),
  ACTIVATION_SERVER_PROVISION_API: Joi.string().trim().allow("").default(""),
  ACTIVATION_SERVER_CLIENT_CODE: Joi.string().trim().allow("").default(""),
  LICENSE_ENCRYPTION_KEY: Joi.string().trim().allow("").default(""),
  LICENSE_MGMT_SECRET_KEY: Joi.string().trim().allow("").default(""),
  LICENSE_NOTIFICATION_EMAIL: Joi.string().trim().allow("").default(""),
  LICENSE_VALIDATION_CACHE_TTL_MS: Joi.number().integer().min(0).default(300000),
  EMAIL_TRIGGER: Joi.string()
    .valid("true", "false", "1", "0", "yes", "no")
    .insensitive()
    .default("false")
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
  activationServer: {
    baseUrl: String(value.ACTIVATION_SERVER_BASE_URL || "")
      .trim()
      .replace(/'/g, "")
      .replace(/\/$/, ""),
    checkStatusApi: String(value.ACTIVATION_SERVER_CHECK_STATUS_API || "/api/license/status")
      .trim()
      .replace(/'/g, ""),
    requestApi: String(value.ACTIVATION_SERVER_REQUEST_API || "/api/license/web/request")
      .trim()
      .replace(/'/g, ""),
    internalKey: String(value.ACTIVATION_SERVER_INTERNAL_KEY || "")
      .trim()
      .replace(/'/g, ""),
    timeoutMs: value.ACTIVATION_SERVER_TIMEOUT_MS,
    defaultDuration: value.ACTIVATION_SERVER_DEFAULT_DURATION,
    defaultDurationType: String(value.ACTIVATION_SERVER_DEFAULT_DURATION_TYPE || "YEAR")
      .trim()
      .replace(/'/g, ""),
    autoProvisionClient: !["false", "0", "no"].includes(
      String(value.ACTIVATION_SERVER_AUTO_PROVISION_CLIENT || "false").toLowerCase()
    ),
    username: String(value.ACTIVATION_SERVER_USERNAME || "")
      .trim()
      .replace(/'/g, ""),
    password: String(value.ACTIVATION_SERVER_PASSWORD || "").replace(/'/g, ""),
    loginApi: String(value.ACTIVATION_SERVER_LOGIN_API || "/api/auth/login")
      .trim()
      .replace(/'/g, ""),
    apiKey: String(value.ACTIVATION_SERVER_API_KEY || "")
      .trim()
      .replace(/'/g, ""),
    authHeader: String(value.ACTIVATION_SERVER_AUTH_HEADER || "Authorization")
      .trim()
      .replace(/'/g, ""),
    provisionApi: String(value.ACTIVATION_SERVER_PROVISION_API || "")
      .trim()
      .replace(/'/g, ""),
    clientCode: String(value.ACTIVATION_SERVER_CLIENT_CODE || "")
      .trim()
      .replace(/'/g, "")
  },
  license: {
    encryptionKey: String(value.LICENSE_ENCRYPTION_KEY || "")
      .trim()
      .replace(/'/g, ""),
    mgmtSecretKey: String(value.LICENSE_MGMT_SECRET_KEY || "")
      .trim()
      .replace(/'/g, ""),
    notificationEmail: String(value.LICENSE_NOTIFICATION_EMAIL || "")
      .trim()
      .replace(/'/g, ""),
    validationCacheTtlMs: value.LICENSE_VALIDATION_CACHE_TTL_MS,
    emailTrigger: !["false", "0", "no"].includes(String(value.EMAIL_TRIGGER || "false").toLowerCase())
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
  },
  db1: {
    enabled: Boolean(
      sanitizeString(value.DB_HOST1) &&
        sanitizeString(value.DB_USER1) &&
        sanitizeString(value.DB_DATABASE1)
    ),
    host: sanitizeString(value.DB_HOST1).replace(/'/g, ""),
    port: value.DB_PORT1,
    user: sanitizeString(value.DB_USER1).replace(/'/g, ""),
    password: String(value.DB_PASSWORD1 ?? "").replace(/'/g, ""),
    database: sanitizeString(value.DB_DATABASE1).replace(/'/g, ""),
    pool: {
      max: value.DB_POOL_MAX1,
      min: value.DB_POOL_MIN1,
      acquire: value.DB_POOL_ACQUIRE1,
      idle: value.DB_POOL_IDLE1
    }
  }
};
