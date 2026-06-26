import express from "express";
import { validateRequest, validateUpdateRequest } from "../../middleware/validationMiddleware.js";
import { VerifyToken, APIPermission } from "../../middleware/authMiddleware.js";
import { errorDetailSchema } from "../../validation/schema.js"
import * as models from "../../models/exportIndex.js";
import { createErrorDetail } from "../../controllers/errorMapController.js";

const router = express.Router();
router.post("/", VerifyToken, APIPermission("Adderrordetail"), validateRequest(errorDetailSchema, models.ErrorDetail), createErrorDetail);

export default router;

