import express from "express";
import { VerifyToken, APIPermission } from "../../middleware/authMiddleware.js";
import { validateRequest } from "../../middleware/validationMiddleware.js";
import { bulkBusinessSettingSchema, bulkInstituteSidebarSchema, sidebarSchema } from "../../validation/schema.js";
import { validateBulkRelationRequest } from "../../middleware/validationMiddleware.js";
import  sidebarController, { createSidebarSettings }  from "../../controllers/sidebarController.js";
import * as models from "../../models/exportIndex.js";

const router = express.Router();
router.post("/", VerifyToken, APIPermission("Addsidebar"), validateRequest(sidebarSchema, models.Sidebar), createSidebarSettings);
router.put("/business_settings", VerifyToken, APIPermission("Updatebusinesssettings"), validateBulkRelationRequest(bulkBusinessSettingSchema), sidebarController.updateControlBusinesssettings);
router.put("/", VerifyToken, APIPermission("Updateinstitutesidebar"), validateBulkRelationRequest(bulkInstituteSidebarSchema), sidebarController.updateControlISS);


export default router;