import express from "express";
import { VerifyToken, APIPermission } from "../../middleware/authMiddleware.js";
import { validateRequest } from "../../middleware/validationMiddleware.js";
import { bulkBusinessSettingSchema, bulkInstituteSidebarSchema } from "../../validation/schema.js";
import { validateBulkRelationRequest } from "../../middleware/validationMiddleware.js";
import  jsonSettingController  from "../../controllers/jsonSettingController.js";
import * as models from "../../models/exportIndex.js";

const router = express.Router();
router.get("", VerifyToken, jsonSettingController.findAll);
router.get("/:id", VerifyToken, jsonSettingController.findById);
router.put("/:id", VerifyToken, jsonSettingController.updateJSONsettings);


export default router;