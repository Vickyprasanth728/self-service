import express from "express";
import { validateRequest, validateBulkRelationRequest } from "../../middleware/validationMiddleware.js";
import { VerifyToken, APIPermission } from "../../middleware/authMiddleware.js";
import { instituteSchema, bulkInstituteErrMapSchema} from "../../validation/schema.js"
import * as models from "../../models/exportIndex.js";
import { createInstitute } from "../../controllers/instituteController.js";
import instituteController from "../../controllers/instituteController.js";

const router = express.Router();
router.post("/", VerifyToken, APIPermission("Addinstitute"), validateRequest(instituteSchema, models.Institute), createInstitute);
router.put("/", VerifyToken, APIPermission("Editinstituteerrormap"), validateBulkRelationRequest(bulkInstituteErrMapSchema), instituteController.updateControlInsErrMap);
export default router;

