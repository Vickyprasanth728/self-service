import axios from "axios";
import {
  getActivationServerConfig,
  getLicenseCryptoConfig,
  isActivationServerConfigured
} from "../config/activationServer.config.js";
import { LicenseError } from "../utils/LicenseError.js";
import { normalizeActivationResponse } from "../utils/normalizeActivationResponse.js";
import {
  isEncryptedLicenseMgmtResponse,
  unwrapLicenseMgmtResponse
} from "../utils/licenseMgmtCrypto.js";
import { logger } from "../../../config/logger.js";

const buildUrl = (baseUrl, path) => {
  const base = String(baseUrl || "").replace(/\/$/, "");
  const p = String(path || "").startsWith("/") ? path : `/${path}`;
  return `${base}${p}`;
};

const usesEncryptedWebRequest = (path) =>
  String(path || "")
    .toLowerCase()
    .includes("web/request");

const buildActivationRequestPayload = (path, params, cfg) => {
  const softwareKey = String(params.softwareKey || params.hardwareDetails || "").trim();
  const clientId = String(params.clientId || "").trim();

  if (usesEncryptedWebRequest(path)) {
    return {
      client_id: clientId,
      software_name: params.softwareName,
      institute_name: params.instituteName,
      terminal_name: params.terminalName,
      software_key: softwareKey
    };
  }

  const licenseId = String(params.licenseId || clientId || "").trim();
  return {
    client_id: clientId || licenseId,
    license_id: licenseId,
    software_name: params.softwareName,
    institute_name: params.instituteName,
    terminal_name: params.terminalName,
    software_key: softwareKey,
    hardware_details: softwareKey,
    duration: Number(params.duration ?? cfg.defaultDuration),
    durationType: String(params.durationType ?? cfg.defaultDurationType).toUpperCase(),
    type: "key",
    autoApprove: true
  };
};

const extractActivationResponseBody = (data) => {
  if (!data || typeof data !== "object") {
    return null;
  }
  try {
    const { mgmtSecretKey } = getLicenseCryptoConfig();
    return unwrapLicenseMgmtResponse(data, mgmtSecretKey);
  } catch {
    return data;
  }
};

const resolveActivationErrorMessage = (response, decryptedResponse, url) =>
  decryptedResponse?.message ||
  decryptedResponse?.error ||
  response?.data?.message ||
  response?.data?.error ||
  `Activation server returned HTTP ${response?.status} for ${url}`;

const buildActivationServerFailure = (response, decryptedResponse, url, payload) => {
  const message = resolveActivationErrorMessage(response, decryptedResponse, url);

  if (/data too long for column 'software_key'/i.test(message)) {
    const err = new LicenseError("ACTIVATION_SERVER_ERROR", {
      message:
        "Activation server could not store software_key because the remote database column is too small. Ask the license server admin to increase the software_key column size (TEXT).",
      details: {
        url,
        status: response?.status,
        remoteMessage: message,
        softwareKeyLength: String(payload?.software_key || "").length
      }
    });
    err.remoteMessage = message;
    return err;
  }

  if (/invalid client id/i.test(message)) {
    return new LicenseError("INVALID_CLIENT_ID", {
      message,
      details: { url, status: response?.status, body: decryptedResponse }
    });
  }

  const err = new LicenseError("ACTIVATION_SERVER_ERROR", {
    message,
    details: { url, status: response?.status, params: payload, body: decryptedResponse }
  });
  err.remoteMessage = message;
  return err;
};

const handleActivationHttpResponse = (response, url, payload) => {
  const decryptedResponse = extractActivationResponseBody(response.data);

  if (response.status >= 400 || decryptedResponse?.success === false) {
    throw buildActivationServerFailure(response, decryptedResponse, url, payload);
  }

  logger.info("Activation server response received", {
    url,
    status: response.status,
    encrypted: Boolean(response.data?.encrypted)
  });

  const normalized = normalizeActivationResponse(decryptedResponse);
  return {
    ...normalized,
    data: decryptedResponse
  };
};

const ensureConfigured = () => {
  if (!isActivationServerConfigured()) {
    throw new LicenseError("ACTIVATION_SERVER_ERROR", {
      message: "Activation server is not configured (BASE_URL / CHECK_STATUS_API)"
    });
  }
};

/**
 * GET /api/license/status — no internal key (ICS behavior).
 */
export const checkLicenseStatus = async ({ platform, clientId, softwareName }) => {
  ensureConfigured();
  const cfg = getActivationServerConfig();
  const url = buildUrl(cfg.baseUrl, cfg.checkStatusApi);

  try {
    const response = await axios.get(url, {
      params: {
        platform: platform || "web",
        client_id: clientId,
        software_name: softwareName
      },
      headers: { Accept: "application/json" },
      timeout: cfg.timeoutMs,
      validateStatus: () => true
    });

    if (response.status >= 500) {
      throw new LicenseError("ACTIVATION_SERVER_ERROR", {
        details: { status: response.status, body: response.data }
      });
    }

    const rawResponse = response.data;
    const { mgmtSecretKey } = getLicenseCryptoConfig();
    const decryptedResponse = unwrapLicenseMgmtResponse(rawResponse, mgmtSecretKey);

    return {
      ...decryptedResponse,
      __trustedEncryptedEnvelope: isEncryptedLicenseMgmtResponse(rawResponse)
    };
  } catch (err) {
    if (err instanceof LicenseError) throw err;
    logger.error("Activation server status request failed", { error: err.message });
    throw new LicenseError("ACTIVATION_SERVER_ERROR", {
      details: { reason: err.message }
    });
  }
};

/**
 * POST activation request — decrypt envelope before normalize (ICS).
 */
export const requestActivation = async ({
  clientId,
  licenseId,
  softwareName,
  instituteName,
  terminalName,
  softwareKey,
  hardwareDetails,
  duration,
  durationType
}) => {
  ensureConfigured();
  const cfg = getActivationServerConfig();

  if (!cfg.internalKey) {
    throw new LicenseError("ACTIVATION_SERVER_ERROR", {
      message: "ACTIVATION_SERVER_INTERNAL_KEY is not configured in .env"
    });
  }

  const path = cfg.requestApi;
  const url = buildUrl(cfg.baseUrl, path);
  const payload = buildActivationRequestPayload(
    path,
    {
      clientId,
      licenseId,
      softwareName,
      instituteName,
      terminalName,
      softwareKey,
      hardwareDetails,
      duration,
      durationType
    },
    cfg
  );

  const headers = {
    "Content-Type": "application/json",
    "X-Activation-Internal-Key": cfg.internalKey
  };

  try {
    logger.info("Calling activation server request", { url, clientId, softwareName });

    const response = await axios.post(url, payload, {
      headers,
      timeout: cfg.timeoutMs,
      validateStatus: () => true
    });

    return handleActivationHttpResponse(response, url, payload);
  } catch (err) {
    if (err instanceof LicenseError) throw err;

    const code = err.code || err.cause?.code;
    if (code === "ECONNREFUSED" || code === "ENOTFOUND") {
      throw new LicenseError("ACTIVATION_SERVER_ERROR", {
        message: `Activation server is unreachable at ${url}.`,
        details: { url, code }
      });
    }

    if (err.response) {
      const decryptedResponse = extractActivationResponseBody(err.response.data);
      throw buildActivationServerFailure(err.response, decryptedResponse, url, payload);
    }

    logger.error("Activation server request failed", { error: err.message });
    throw new LicenseError("ACTIVATION_SERVER_ERROR", {
      details: { reason: err.message }
    });
  }
};

export const isRetriablePendingRemoteError = (err) => {
  const msg = [err?.message, err?.remoteMessage, err?.details?.remoteMessage]
    .filter(Boolean)
    .join(" ");
  return /data too long for column 'software_key'|duplicate entry|already exists/i.test(msg);
};

export const activationServerClient = {
  checkLicenseStatus,
  requestActivation,
  isConfigured: isActivationServerConfigured,
  isStatusConfigured: isActivationServerConfigured
};
