import axios from "axios";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { centralAdminConfig } from "../config/centralAdmin.config.js";

export const normalizeCentralAdminApiUrl = (baseUrl) => {
  const trimmed = String(baseUrl || "").trim().replace(/\/$/, "");
  if (!trimmed) {
    throw new AppError({
      statusCode: 503,
      code: ERROR_CODES.CENTRAL_ADMIN_API_ERROR,
      message: "Central Admin API URL is empty or missing in business settings"
    });
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  return withProtocol.replace(/\/$/, "");
};

export class CentralAdminApiClient {
  constructor(options = {}) {
    this.timeoutMs = Number(options.timeoutMs || centralAdminConfig.timeoutMs || 15000);
  }

  async postSelfServiceTransactions(payload, apiUrl) {
    const url = normalizeCentralAdminApiUrl(apiUrl);

    try {
      const response = await axios.request({
        method: "POST",
        url,
        data: payload,
        timeout: this.timeoutMs,
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json"
        },
        validateStatus: () => true
      });

      if (response.status >= 500) {
        throw new AppError({
          statusCode: 502,
          code: ERROR_CODES.CENTRAL_ADMIN_API_ERROR,
          message: `Central Admin API returned HTTP ${response.status}`
        });
      }

      if (response.status >= 400) {
        const detail =
          typeof response.data === "string" && response.data
            ? response.data
            : typeof response.data?.message === "string"
              ? response.data.message
              : `Central Admin API returned HTTP ${response.status}`;
        throw new AppError({
          statusCode: 502,
          code: ERROR_CODES.CENTRAL_ADMIN_API_ERROR,
          message: detail
        });
      }

      return response.data ?? { status: true };
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      if (error.code === "ECONNABORTED") {
        throw new AppError({
          statusCode: 504,
          code: ERROR_CODES.CENTRAL_ADMIN_API_ERROR,
          message: "Central Admin API request timed out"
        });
      }

      if (error.code === "ENOTFOUND" || error.code === "ECONNREFUSED") {
        throw new AppError({
          statusCode: 502,
          code: ERROR_CODES.CENTRAL_ADMIN_API_ERROR,
          message: "Unable to reach Central Admin API"
        });
      }

      throw new AppError({
        statusCode: 502,
        code: ERROR_CODES.CENTRAL_ADMIN_API_ERROR,
        message: error.message || "Central Admin API request failed"
      });
    }
  }
}

export const centralAdminApiClient = new CentralAdminApiClient();
