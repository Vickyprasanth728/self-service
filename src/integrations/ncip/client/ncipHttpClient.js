import axios from "axios";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { fileLog } from "../../../common/logging/selfserviceFileLog.js";
import { redactSensitiveText } from "../../../common/logging/redactSensitive.js";

const summarizeXml = (xml) => {
  const text = String(xml ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= 240) {
    return text;
  }
  return `${text.slice(0, 240)}...`;
};

const isPlausibleHostname = (hostname) => {
  if (!hostname || /^(SIP|NCIP)$/i.test(hostname)) {
    return false;
  }
  if (/^\d+$/.test(hostname)) {
    return false;
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    return true;
  }
  return hostname.includes(".");
};

const buildNcipEndpointCandidate = (rawHost, port) => {
  if (/^(SIP|NCIP)$/i.test(rawHost)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message:
        `Invalid ncipHost '${rawHost}'. Set businessinstitute ncipHost to a URL or host:port ` +
        "(for example http://192.168.1.10:3011), not the communicationType value."
    });
  }

  if (/^https?:\/\//i.test(rawHost)) {
    return rawHost;
  }

  if (/^[\w.-]+:\d+$/.test(rawHost) || /^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(rawHost)) {
    return `http://${rawHost}`;
  }

  if (port) {
    return `http://${rawHost}:${port}`;
  }

  return `http://${rawHost}`;
};

const normalizeEndpoint = (config) => {
  const rawHost = String(config.host ?? "").trim();
  if (!rawHost) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message:
        "NCIP endpoint missing. Set businessinstitute ncipHost for this terminal (URL or host:port)."
    });
  }

  const port = config.port ? Number(config.port) : null;
  let candidate;
  try {
    candidate = buildNcipEndpointCandidate(rawHost, port);
    const url = new URL(candidate);

    if (!isPlausibleHostname(url.hostname)) {
      throw new Error("invalid hostname");
    }

    if (!url.port && port) {
      url.port = String(port);
    }

    return url.toString().replace(/\/$/, "");
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message:
        `Invalid ncipHost '${rawHost}'. Use a full URL (http://host:port) or host:port in businessinstitute.`
    });
  }
};

export class NcipHttpClient {
  constructor(config) {
    this.config = config;
    this.endpoint = normalizeEndpoint(config);
  }

  async send(xml) {
    try {
      void fileLog.writeNcipSent(redactSensitiveText(`${this.endpoint} ${summarizeXml(xml)}`));
      const response = await axios.post(this.endpoint, xml, {
        headers: {
          "Content-Type": "application/xml",
          Accept: "application/xml"
        },
        timeout: Number(this.config.timeout_ms || 10000)
      });
      const body =
        typeof response.data === "string" ? response.data : JSON.stringify(response.data ?? "");
      void fileLog.writeNcipReceived(redactSensitiveText(summarizeXml(body)));
      return response.data;
    } catch (error) {
      const responseData = error.response?.data;
      const detail =
        typeof responseData === "string"
          ? responseData.slice(0, 500)
          : responseData
            ? JSON.stringify(responseData).slice(0, 500)
            : error.message || "NCIP request failed";
      void fileLog.writeError(`NCIP request failed (${this.endpoint}): ${detail}`, {
        stack: error.stack
      });
      throw new AppError({
        statusCode: 502,
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: detail
      });
    }
  }
}
