import axios from "axios";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { fileLog } from "../../../common/logging/selfserviceFileLog.js";
import { redactSensitiveText } from "../../../common/logging/redactSensitive.js";

const PROTOCOL_NAME_HOSTS = /^(SIP|NCIP|AUTOLIB|SOUL|EGRANTALAYA)$/i;

const summarizeXml = (xml) => {
  const text = String(xml ?? "").replace(/\s+/g, " ").trim();
  if (text.length <= 240) {
    return text;
  }
  return `${text.slice(0, 240)}...`;
};

const normalizeEndpoint = (config) => {
  const rawHost = String(config.host ?? "").trim();
  if (!rawHost) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message:
        "EGRANTALAYA endpoint missing. Set businessinstitute egrantalayaHost to a full .asmx URL."
    });
  }

  if (PROTOCOL_NAME_HOSTS.test(rawHost)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message:
        `Invalid egrantalayaHost '${rawHost}'. Set a real SOAP URL ` +
        "(for example http://server/path/service.asmx), not the communicationType value."
    });
  }

  if (/^https?:\/\//i.test(rawHost)) {
    return rawHost;
  }

  return `http://${rawHost}`;
};

export class EgrantalayaHttpClient {
  constructor(config) {
    this.config = config;
    this.endpoint = normalizeEndpoint(config);
  }

  async send(soapAction, xml) {
    try {
      void fileLog.writeNcipSent(
        redactSensitiveText(`EGRANTALAYA ${this.endpoint} ${soapAction} ${summarizeXml(xml)}`)
      );
      const response = await axios.post(this.endpoint, xml, {
        headers: {
          "Content-Type": "text/xml; charset=utf-8",
          Accept: "*/*",
          SOAPAction: `"${soapAction}"`,
          "User-Agent": "PostmanRuntime/7.51.1"
        },
        timeout: Number(this.config.timeout_ms || 20000)
      });
      const body =
        typeof response.data === "string" ? response.data : JSON.stringify(response.data ?? "");
      void fileLog.writeNcipReceived(redactSensitiveText(summarizeXml(body)));
      return body;
    } catch (error) {
      const responseData = error.response?.data;
      const detail =
        typeof responseData === "string"
          ? responseData.slice(0, 500)
          : responseData
            ? JSON.stringify(responseData).slice(0, 500)
            : error.message || "EGRANTALAYA request failed";
      void fileLog.writeError(`EGRANTALAYA request failed (${this.endpoint}): ${detail}`, {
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
