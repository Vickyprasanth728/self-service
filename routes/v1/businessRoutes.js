import express from "express";
import { APIPermission, VerifyToken } from "../../middleware/authMiddleware.js";
import { validateRequest } from "../../middleware/validationMiddleware.js";
import { bsSchema } from "../../validation/schema.js"
import { getBusinessSettings,getScreenConfig, getFlowConfig, getSidebarSettings, createBusinessSettings, updateBusinessSettings, settingsConfig } from "../../controllers/businessController.js";
import * as models from "../../models/exportIndex.js";

const router = express.Router();
router.post("/", VerifyToken, APIPermission("Addbusinesssetting"), validateRequest(bsSchema, models.BusinessSettings), createBusinessSettings);
router.put("/:id", VerifyToken, APIPermission("Editbusinesssetting"), validateRequest(bsSchema, models.BusinessSettings), updateBusinessSettings);
router.get("/get_business_settings",VerifyToken, getBusinessSettings);
router.get('/get_sidebar', VerifyToken, getSidebarSettings);
router.get('/get_screen_config', VerifyToken, getScreenConfig);
router.get('/get_flow_config', VerifyToken, getFlowConfig);
router.get("/get_settings_config",VerifyToken, settingsConfig);

export default router;
