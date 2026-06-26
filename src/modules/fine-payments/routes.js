import { Router } from "express";
import { finePaymentController } from "./controllers/finePayment.controller.js";

const router = Router();

router.post("/fines", (req, res, next) => finePaymentController.getFineDetails(req, res, next));

router.post("/fine-payments/create-qr", (req, res, next) =>
  finePaymentController.createPaymentQr(req, res, next)
);

router.put("/fine-payments/manual", (req, res, next) =>
  finePaymentController.manualFineUpdate(req, res, next)
);

router.get("/fine-payments/status/:paymentLinkId", (req, res, next) =>
  finePaymentController.getPaymentStatus(req, res, next)
);

router.post("/razorpay/webhook", (req, res, next) =>
  finePaymentController.razorpayWebhook(req, res, next)
);

export default router;
