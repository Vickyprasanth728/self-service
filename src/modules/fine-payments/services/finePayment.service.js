import { sequelize } from "../../../config/database.js";
import { FinePayment } from "../../../models/FinePayment.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { roundMoney, sumAllocatedAmount } from "../utils/money.js";
import { parseAllocatedItems } from "../utils/parseAllocatedItems.js";
import { normalizeFineDetailsResponse } from "../normalizers/fineDetailsNormalizer.js";
import { lookupPatronFines, updateKohaFines } from "./kohaFine.service.js";
import { buildPaymentPlan } from "./paymentPlan.service.js";
import {
  resolveRazorpayCredentialsForPayment,
  resolveRazorpayCredentialsForRequest
} from "./razorpayCredentials.service.js";
import {
  buildQrImageDataUrl,
  createQrCode,
  fetchQrCode,
  resolveQrCodePaid,
  verifyWebhookSignature
} from "./razorpay.service.js";

export const getFineDetails = async ({ patronid }) => {
  const kohaData = await lookupPatronFines(String(patronid || "").trim());

  return {
    success: true,
    data: normalizeFineDetailsResponse(kohaData)
  };
};

export const createPaymentQr = async ({
  patronid,
  pay_amount,
  items,
  institute_id,
  terminal_id
}) => {
  const credentials = await resolveRazorpayCredentialsForRequest({
    institute_id,
    terminal_id
  });

  const plan = await buildPaymentPlan({ patronid, pay_amount, items });

  // QR = single total only (sum of all item allocations)
  const qrCode = await createQrCode({
    amountInRupees: plan.total_amount,
    patronid: plan.patronid,
    allocatedItems: plan.allocated_items,
    credentials,
    instituteId: credentials.instituteId,
    terminalId: credentials.terminalId
  });

  const qrImage = await buildQrImageDataUrl(qrCode);

  await FinePayment.create({
    patronid: plan.patronid,
    qr_code_id: qrCode.id,
    requested_amount: plan.total_amount,
    allocated_items: plan.allocated_items,
    status: "PENDING",
    koha_updated: false,
    institute_id: credentials.instituteId,
    terminal_id: credentials.terminalId
  });

  return {
    success: true,
    patronid: plan.patronid,
    institute_id: credentials.instituteId,
    terminal_id: credentials.terminalId,
    pay_amount: plan.pay_amount,
    total_amount: plan.total_amount,
    items: plan.items,
    allocated_items: plan.allocated_items,
    qr_code_id: qrCode.id,
    payment_link_id: qrCode.id,
    qr_image_url: qrCode.image_url || null,
    qr_image: qrImage
  };
};

const normalizeManualFineRows = (payload) => {
  const rows = Array.isArray(payload) ? payload : payload?.items;

  if (!Array.isArray(rows) || rows.length === 0) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Request body must be a non-empty array"
    });
  }

  const normalized = rows.map((row, index) => {
    const patronid = String(row?.patronid || "").trim();
    const itemid = String(row?.itemid || "").trim();
    const manager_id = String(row?.manager_id || patronid).trim();
    const amount = roundMoney(row?.amount);

    if (!patronid) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `patronid is required at row ${index + 1}`
      });
    }

    if (!itemid) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `itemid is required at row ${index + 1}`
      });
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `amount must be greater than 0 at row ${index + 1}`
      });
    }

    if (!manager_id) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `manager_id is required at row ${index + 1}`
      });
    }

    return { patronid, itemid, manager_id, amount };
  });

  const distinctPatrons = [...new Set(normalized.map((row) => row.patronid))];
  if (distinctPatrons.length !== 1) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "All rows must use the same patronid"
    });
  }

  return normalized;
};

const validateManualRowsAgainstKoha = (rows, kohaData) => {
  const overdueItems = Array.isArray(kohaData?.overdue_items) ? kohaData.overdue_items : [];
  const pendingFineByItem = new Map();

  for (const item of overdueItems) {
    const itemid = String(item?.itemid || "").trim();
    const pending = roundMoney(item?.fine);
    if (itemid) {
      pendingFineByItem.set(itemid, pending);
    }
  }

  const groupedAmountByItem = new Map();
  for (const row of rows) {
    groupedAmountByItem.set(row.itemid, roundMoney((groupedAmountByItem.get(row.itemid) || 0) + row.amount));
  }

  const invalidItemIds = [...groupedAmountByItem.keys()].filter((itemid) => !pendingFineByItem.has(itemid));
  if (invalidItemIds.length) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message:
        invalidItemIds.length === 1
          ? `Invalid itemid: ${invalidItemIds[0]}`
          : `Invalid itemids: ${invalidItemIds.join(", ")}`
    });
  }

  for (const [itemid, totalAmount] of groupedAmountByItem.entries()) {
    const pending = pendingFineByItem.get(itemid) ?? 0;
    if (totalAmount > pending) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `Amount for item ${itemid} exceeds pending fine of ${pending}`
      });
    }
  }
};

export const manualFineUpdate = async (payload) => {
  const rows = normalizeManualFineRows(payload);
  const patronid = rows[0].patronid;

  const kohaData = await lookupPatronFines(patronid);
  validateManualRowsAgainstKoha(rows, kohaData);

  await updateKohaFines(rows, patronid);

  return {
    success: true,
    message: "Manual fine update completed successfully",
    patronid,
    updated_count: rows.length,
    items: rows
  };
};

export const getPaymentStatus = async (paymentReferenceId) => {
  const qrCodeId = String(paymentReferenceId || "").trim();

  if (!qrCodeId) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "payment reference id is required"
    });
  }

  const transaction = await FinePayment.findOne({
    where: { qr_code_id: qrCodeId }
  });

  if (!transaction) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Payment transaction not found"
    });
  }

  const allocatedItems = parseAllocatedItems(transaction.allocated_items);

  if (transaction.status === "SUCCESS") {
    return {
      success: true,
      status: "SUCCESS",
      total_amount: roundMoney(transaction.requested_amount),
      allocated_items: allocatedItems
    };
  }

  const credentials = await resolveRazorpayCredentialsForPayment(transaction);
  const qrCode = await fetchQrCode(qrCodeId, credentials);
  const { paid, payments } = await resolveQrCodePaid(qrCodeId, qrCode, credentials);

  if (paid) {
    const capturedPayment = payments.find(
      (payment) => String(payment?.status || "").toLowerCase() === "captured"
    );

    await completeFinePayment({
      transaction,
      razorpayPaymentId: capturedPayment?.id || null,
      qrCode
    });
  }

  await transaction.reload();

  const response = {
    success: true,
    status: transaction.status,
    total_amount: roundMoney(transaction.requested_amount),
    allocated_items: parseAllocatedItems(transaction.allocated_items)
  };

  if (transaction.status === "PENDING") {
    response.razorpay = {
      qr_status: qrCode.status,
      close_reason: qrCode.close_reason || null,
      payment_amount: Number(qrCode.payment_amount || 0),
      payments_amount_received: Number(qrCode.payments_amount_received || 0),
      payments_count: Number(qrCode.payments_count || 0)
    };
  }

  return response;
};

const assertPaidAmountMatchesPlan = (transaction, qrCode) => {
  const expectedPaise = Math.round(roundMoney(transaction.requested_amount) * 100);
  const receivedPaise = Number(qrCode?.payments_amount_received || 0);
  const qrAmountPaise = Number(qrCode?.payment_amount || 0);

  if (qrAmountPaise > 0 && qrAmountPaise !== expectedPaise) {
    throw new AppError({
      statusCode: 502,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: "Razorpay QR amount does not match payment plan total"
    });
  }

  if (receivedPaise > 0 && receivedPaise < expectedPaise) {
    throw new AppError({
      statusCode: 402,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Payment amount received is less than requested total"
    });
  }
};

const completeFinePayment = async ({ transaction, razorpayPaymentId, qrCode }) => {
  await sequelize.transaction(async (dbTransaction) => {
    const locked = await FinePayment.findOne({
      where: { id: transaction.id },
      lock: dbTransaction.LOCK.UPDATE,
      transaction: dbTransaction
    });

    if (!locked || locked.status === "SUCCESS") {
      return;
    }

    const allocatedItems = parseAllocatedItems(locked.allocated_items);
    const allocatedTotal = sumAllocatedAmount(allocatedItems);
    const requestedTotal = roundMoney(locked.requested_amount);

    if (Math.abs(allocatedTotal - requestedTotal) > 0.01) {
      throw new AppError({
        statusCode: 500,
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: "Stored allocation total does not match QR total amount"
      });
    }

    if (qrCode) {
      assertPaidAmountMatchesPlan(locked, qrCode);
    }

    if (!locked.koha_updated) {
      // Koha: multiple rows — one per itemid with its allocated amount
      await updateKohaFines(allocatedItems, locked.patronid);
      locked.koha_updated = true;
    }

    locked.status = "SUCCESS";

    if (razorpayPaymentId) {
      locked.razorpay_payment_id = razorpayPaymentId;
    }

    await locked.save({ transaction: dbTransaction });
  });

  await transaction.reload();
  return transaction;
};

export const handleRazorpayWebhook = async ({ signature, rawBody, eventPayload }) => {
  if (!verifyWebhookSignature(rawBody, signature)) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid signature"
    });
  }

  const event = eventPayload?.event;

  if (event !== "qr_code.credited" && event !== "payment.captured") {
    return { success: true, ignored: true };
  }

  const qrCodeId =
    eventPayload?.payload?.qr_code?.entity?.id ||
    eventPayload?.payload?.payment?.entity?.qr_code_id;

  if (!qrCodeId) {
    return { success: true, ignored: true };
  }

  const transaction = await FinePayment.findOne({
    where: { qr_code_id: qrCodeId }
  });

  if (!transaction) {
    return { success: true, ignored: true };
  }

  if (transaction.status === "SUCCESS") {
    return { success: true, duplicate: true };
  }

  const credentials = await resolveRazorpayCredentialsForPayment(transaction);
  const qrCode = await fetchQrCode(qrCodeId, credentials);
  const { paid } = await resolveQrCodePaid(qrCodeId, qrCode, credentials);

  if (!paid) {
    return { success: true, pending: true };
  }

  const razorpayPaymentId =
    eventPayload?.payload?.payment?.entity?.id || transaction.razorpay_payment_id;

  await completeFinePayment({
    transaction,
    razorpayPaymentId,
    qrCode
  });

  return { success: true };
};
