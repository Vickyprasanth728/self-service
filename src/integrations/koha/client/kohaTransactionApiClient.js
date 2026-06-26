import axios from "axios";
import { env } from "../../../config/env.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

const normalizeBaseUrl = (baseUrl) => {
  const trimmed = String(baseUrl || "").trim().replace(/\/$/, "");
  if (!trimmed) {
    throw new AppError({
      statusCode: 503,
      code: ERROR_CODES.KOHA_API_ERROR,
      message:
        "Koha transaction API is not configured. Set KOHA_TRANSACTION_API_BASE_URL (e.g. http://157.173.222.158/kohatransactionapi)."
    });
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  return withProtocol.replace(/\/$/, "");
};

export class KohaTransactionApiClient {
  constructor(options = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl || env.koha.transactionApiBaseUrl);
    this.timeoutMs = Number(options.timeoutMs || env.koha.transactionApiTimeoutMs || 15000);
  }

  buildUrl(path) {
    const normalizedPath = String(path || "").startsWith("/") ? path : `/${path}`;
    return `${this.baseUrl}${normalizedPath}`;
  }

  async request({ method = "GET", path, params, data }) {
    const url = this.buildUrl(path);

    try {
      const response = await axios.request({
        method,
        url,
        params,
        data,
        timeout: this.timeoutMs,
        headers: {
          Accept: "application/json",
          ...(data ? { "Content-Type": "application/json" } : {})
        },
        validateStatus: () => true
      });

      if (response.status >= 500) {
        throw new AppError({
          statusCode: 502,
          code: ERROR_CODES.KOHA_API_ERROR,
          message: `Koha API returned HTTP ${response.status}`
        });
      }

      if (response.status >= 400) {
        throw new AppError({
          statusCode: 502,
          code: ERROR_CODES.KOHA_API_ERROR,
          message:
            typeof response.data === "string" && response.data
              ? response.data
              : `Koha API returned HTTP ${response.status}`
        });
      }

      if (response.data === null || response.data === undefined || response.data === "") {
        throw new AppError({
          statusCode: 502,
          code: ERROR_CODES.KOHA_API_ERROR,
          message: "Koha API returned an empty response"
        });
      }

      if (typeof response.data === "string") {
        try {
          return JSON.parse(response.data);
        } catch {
          throw new AppError({
            statusCode: 502,
            code: ERROR_CODES.KOHA_API_ERROR,
            message: "Koha API returned invalid JSON"
          });
        }
      }

      return response.data;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      if (error.code === "ECONNABORTED") {
        throw new AppError({
          statusCode: 504,
          code: ERROR_CODES.KOHA_API_ERROR,
          message: "Koha API request timed out"
        });
      }

      if (error.code === "ENOTFOUND" || error.code === "ECONNREFUSED") {
        throw new AppError({
          statusCode: 502,
          code: ERROR_CODES.KOHA_API_ERROR,
          message: "Unable to reach Koha API"
        });
      }

      throw new AppError({
        statusCode: 502,
        code: ERROR_CODES.KOHA_API_ERROR,
        message: error.message || "Koha API request failed"
      });
    }
  }

  async get(path, params) {
    return this.request({ method: "GET", path, params });
  }

  async post(path, data, params) {
    return this.request({ method: "POST", path, data, params });
  }
}
