import { Router } from "express";
import * as patronController from "../controllers/patron.controller.js";
import { asyncHandler } from "../utils/asyncHandler.js";

/**
 * @param {import('express').RequestHandler} authenticate
 */
export function createPatronRouter(authenticate) {
  const router = Router();

  router.use(authenticate);

  router.get("/", asyncHandler(patronController.list));
  router.get("/:id", asyncHandler(patronController.getOne));
  router.post("/", asyncHandler(patronController.create));
  router.put("/:id", asyncHandler(patronController.update));
  router.delete("/:id", asyncHandler(patronController.remove));

  return router;
}

export default createPatronRouter;
