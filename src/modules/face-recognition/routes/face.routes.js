import { Router } from "express";
import * as faceController from "../controllers/face.controller.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * @param {import('express').RequestHandler} authenticate
 */
export function createFaceRouter(authenticate) {
  const router = Router();

  // Public verify — no auth
  router.post("/recognize", asyncHandler(faceController.recognize));

  // Admin / authenticated routes
  router.post("/enroll", authenticate, asyncHandler(faceController.enroll));
  router.post("/detect", authenticate, asyncHandler(faceController.detect));
  router.get("/:patronDbId", authenticate, asyncHandler(faceController.getFaces));
  router.delete("/:patronDbId", authenticate, asyncHandler(faceController.removeFace));

  return router;
}

export default createFaceRouter;
