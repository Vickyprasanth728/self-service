import express from "express";
import { validateRequest, validateUpdateRequest } from "../../middleware/validationMiddleware.js";
import { VerifyToken } from "../../middleware/authMiddleware.js";
import { terminalSchema } from "../../validation/schema.js"
import * as models from "../../models/exportIndex.js";
import {
  createTerminal,
  findallTerminal,
  findbyidTerminal,
  // deleteTerminal,
  // findAllTerminal,
  // findTerminalById,
  // updateTerminal
} from "../../controllers/terminalController.js";
//import { attachInstitutes } from "../../middleware/attachInstitutes.js";

const router = express.Router();
router.post("/", VerifyToken, validateRequest(terminalSchema, models.Terminal), createTerminal);
router.get("/", VerifyToken, findallTerminal);
router.get("/:id", VerifyToken, findbyidTerminal);

export default router;

