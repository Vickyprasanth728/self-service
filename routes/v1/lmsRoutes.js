import express from "express";
import { VerifyToken, APIPermission } from "../../middleware/authMiddleware.js";
import { validateRequest } from "../../middleware/validationMiddleware.js";
import { checkInItemSchema, checkOutItemSchema, loopUpItemTitleSchema, loopupSchema, renewitemSchema } from "../../validation/schema.js";
import { validateBulkRelationRequest } from "../../middleware/validationMiddleware.js";
import  lmsController  from "../../controllers/lmsController.js";
import * as models from "../../models/exportIndex.js";

const router = express.Router();
router.post("/lookupuser", VerifyToken, validateRequest(loopupSchema), lmsController.lookupuserFunc);
router.post("/lookupitemtitle", VerifyToken, validateRequest(loopUpItemTitleSchema), lmsController.lookupitemtitleFunc);
router.post("/checkoutitem", VerifyToken, validateRequest(checkOutItemSchema), lmsController.checkoutitemFunc);
router.post("/checkinitem", VerifyToken, validateRequest(checkInItemSchema), lmsController.checkinitemFunc);
router.post("/renewitem", VerifyToken, validateRequest(renewitemSchema), lmsController.renewitemFunc);

export default router;