import axios from "axios";
import crypto from "crypto";
import QRCode from "qrcode";
import { env } from "../../../config/env.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

const RAZORPAY_API_BASE = "https://api.razorpay.com/v1";

const assertRazorpayConfigured = (credentials = null) => {
  const keyId = String(credentials?.keyId || env.razorpay.keyId || "").trim();
  const keySecret = String(credentials?.keySecret || env.razorpay.keySecret || "").trim();

  if (!keyId || !keySecret) {
    throw new AppError({
      statusCode: 503,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message:
        "Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET for the institute/terminal in businessinstitute."
    });
  }

  return { keyId, keySecret };
};

const getAuth = (credentials = null) => {
  const { keyId, keySecret } = assertRazorpayConfigured(credentials);
  return {
    username: keyId,
    password: keySecret
  };
};

const razorpayRequest = async ({ method, path, data, credentials = null }) => {
  try {
    const response = await axios.request({
      method,
      url: `${RAZORPAY_API_BASE}${path}`,
      auth: getAuth(credentials),
      data,
      headers: { "Content-Type": "application/json" },
      timeout: 15000,
      validateStatus: () => true
    });

    if (response.status >= 400) {
      const message =
        response.data?.error?.description ||
        response.data?.error?.reason ||
        `Razorpay API returned HTTP ${response.status}`;

      throw new AppError({
        statusCode: 502,
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message
      });
    }

    return response.data;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }

    if (error.code === "ECONNABORTED") {
      throw new AppError({
        statusCode: 504,
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: "Razorpay API request timed out"
      });
    }

    throw new AppError({
      statusCode: 502,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: error.message || "Razorpay API request failed"
    });
  }
};

export const createQrCode = async ({
  amountInRupees,
  patronid,
  allocatedItems = [],
  credentials = null,
  instituteId = null,
  terminalId = null
}) => {
  const paymentAmountPaise = Math.round(Number(amountInRupees) * 100);

  return razorpayRequest({
    method: "POST",
    path: "/payments/qr_codes",
    credentials,
    data: {
      type: "upi_qr",
      usage: "single_use",
      fixed_amount: true,
      payment_amount: paymentAmountPaise,
      description: "Self Service Library Fine Payment",
      notes: {
        patronid: String(patronid),
        item_count: String(allocatedItems.length),
        total_amount: String(amountInRupees),
        ...(instituteId != null ? { institute_id: String(instituteId) } : {}),
        ...(terminalId != null ? { terminal_id: String(terminalId) } : {})
      }
    }
  });
};

export const fetchQrCode = async (qrCodeId, credentials = null) => {
  return razorpayRequest({
    method: "GET",
    path: `/payments/qr_codes/${encodeURIComponent(qrCodeId)}`,
    credentials
  });
};

export const fetchQrCodePayments = async (qrCodeId, credentials = null) => {
  const response = await razorpayRequest({
    method: "GET",
    path: `/payments/qr_codes/${encodeURIComponent(qrCodeId)}/payments`,
    credentials
  });

  return Array.isArray(response?.items) ? response.items : [];
};

export const isQrCodePaid = (qrCode) => {
  if (!qrCode) {
    return false;
  }

  const status = String(qrCode.status || "").toLowerCase();
  const closeReason = String(qrCode.close_reason || "").toLowerCase();

  if (status === "closed" && (!closeReason || closeReason === "paid")) {
    return true;
  }

  const paymentsReceived = Number(qrCode.payments_amount_received || 0);
  const expectedAmount = Number(qrCode.payment_amount || 0);
  const paymentsCount = Number(qrCode.payments_count || 0);

  if (paymentsCount > 0 && paymentsReceived > 0) {
    return true;
  }

  if (paymentsReceived > 0 && expectedAmount > 0 && paymentsReceived >= expectedAmount) {
    return true;
  }

  return false;
};

export const hasCapturedQrPayment = (payments) =>
  payments.some((payment) => String(payment?.status || "").toLowerCase() === "captured");

export const resolveQrCodePaid = async (qrCodeId, qrCode, credentials = null) => {
  if (isQrCodePaid(qrCode)) {
    return { paid: true, qrCode, payments: [] };
  }

  try {
    const payments = await fetchQrCodePayments(qrCodeId, credentials);
    return {
      paid: hasCapturedQrPayment(payments),
      qrCode,
      payments
    };
  } catch {
    return { paid: false, qrCode, payments: [] };
  }
};

export const verifyWebhookSignature = (rawBody, signatureHeader) => {
  if (!env.razorpay.webhookSecret) {
    throw new AppError({
      statusCode: 503,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: "RAZORPAY_WEBHOOK_SECRET is not configured"
    });
  }

  const signature = String(signatureHeader || "").trim();

  if (!signature) {
    return false;
  }

  const expectedSignature = crypto
    .createHmac("sha256", env.razorpay.webhookSecret)
    .update(rawBody)
    .digest("hex");

  try {
    return crypto.timingSafeEqual(
      Buffer.from(expectedSignature, "utf8"),
      Buffer.from(signature, "utf8")
    );
  } catch {
    return false;
  }
};

export const buildQrImageDataUrl = async (qrCode) => {
  const imageUrl = qrCode?.image_url;

  if (!imageUrl) {
    return null;
  }

  try {
    const response = await axios.get(String(imageUrl), {
      responseType: "arraybuffer",
      timeout: 10000
    });
    const contentType = response.headers["content-type"] || "image/png";
    const base64 = Buffer.from(response.data).toString("base64");
    return `data:${contentType};base64,${base64}`;
  } catch {
    try {
      return await QRCode.toDataURL(String(imageUrl));
    } catch {
      return null;
    }
  }
};
