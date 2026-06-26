import express from "express";
import { validateRequest, validateUpdateRequest} from "../../middleware/validationMiddleware.js";
import { VerifyToken, APIPermission } from "../../middleware/authMiddleware.js";
import { fpermissionsSchema } from "../../validation/schema.js"
import * as models from "../../models/exportIndex.js";
import { createFPermission, deleteFPermission, findAllFPermissions, findFPermissionById, updateFPermission, getRolePermissions } from "../../controllers/fPermissionController.js";
const router = express.Router();

router.post("/", VerifyToken, APIPermission("Addfpermission"), validateRequest(fpermissionsSchema, models.FPermissions), createFPermission);
router.get("/",VerifyToken, APIPermission("Viewfpermission"), findAllFPermissions);
router.get("/nested",VerifyToken, APIPermission("Viewfpermission"), VerifyToken,getRolePermissions);
router.get("/:id",VerifyToken, APIPermission("Viewfpermission"), findFPermissionById);
router.put("/:id", VerifyToken, APIPermission("Updatefpermission"), validateUpdateRequest(fpermissionsSchema, models.FPermissions), updateFPermission);
router.delete("/:id", VerifyToken, APIPermission("Deletefpermission"), deleteFPermission);

export default router;

