import axios from "axios";
import { getActivationServerConfig } from "../config/activationServer.config.js";
import { logger } from "../../../config/logger.js";

let cachedToken = null;
let cachedTokenExpiresAt = 0;

/**
 * Optional login helper for activation server.
 * NOT called by new/renew/verify main flow.
 */
export const getActivationServerAuthToken = async ({ forceRefresh = false } = {}) => {
  const cfg = getActivationServerConfig();
  if (!cfg.baseUrl || !cfg.username || !cfg.password) {
    return null;
  }

  if (!forceRefresh && cachedToken && Date.now() < cachedTokenExpiresAt) {
    return cachedToken;
  }

  const url = `${cfg.baseUrl.replace(/\/$/, "")}${
    cfg.loginApi.startsWith("/") ? cfg.loginApi : `/${cfg.loginApi}`
  }`;

  try {
    const response = await axios.post(
      url,
      { username: cfg.username, password: cfg.password },
      { timeout: cfg.timeoutMs, headers: { "Content-Type": "application/json" } }
    );

    const token =
      response.data?.token ||
      response.data?.access_token ||
      response.data?.data?.token ||
      response.data?.data?.access_token ||
      null;

    if (!token) return null;

    cachedToken = token;
    cachedTokenExpiresAt = Date.now() + 50 * 60 * 1000;
    return token;
  } catch (err) {
    logger.warn("Activation server login failed", { error: err.message });
    return null;
  }
};

export const clearActivationServerAuthCache = () => {
  cachedToken = null;
  cachedTokenExpiresAt = 0;
};
