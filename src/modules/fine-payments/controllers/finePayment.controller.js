import { AppError } from "../../../common/errors/AppError.js";
import * as finePaymentService from "../services/finePayment.service.js";

export class FinePaymentController {
  async getFineDetails(req, res, next) {
    try {
      const result = await finePaymentService.getFineDetails(req.body);
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async createPaymentQr(req, res, next) {
    try {
      const result = await finePaymentService.createPaymentQr(req.body);
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async getPaymentStatus(req, res, next) {
    try {
      const result = await finePaymentService.getPaymentStatus(req.params.paymentLinkId);
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async manualFineUpdate(req, res, next) {
    try {
      const result = await finePaymentService.manualFineUpdate(req.body);
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async razorpayWebhook(req, res, next) {
    try {
      const rawBody = req.rawBody || JSON.stringify(req.body);
      const signature = req.headers["x-razorpay-signature"];

      const result = await finePaymentService.handleRazorpayWebhook({
        rawBody,
        signature,
        eventPayload: req.body
      });

      return res.status(200).json(result);
    } catch (error) {
      if (error instanceof AppError && error.statusCode === 400 && error.message === "Invalid signature") {
        return res.status(400).send("Invalid signature");
      }

      return next(error);
    }
  }
}

export const finePaymentController = new FinePaymentController();
