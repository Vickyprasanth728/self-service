import express from "express";
import { validateRequest, validateUpdateRequest } from "../../middleware/validationMiddleware.js";
import { VerifyToken, APIPermission } from "../../middleware/authMiddleware.js";
import { roleSchema } from "../../validation/schema.js";
import * as models from "../../models/exportIndex.js";

import {
  createRole,
  findAllRoles,
  findRoleById,
  updateRole,
  deleteRole
} from "../../controllers/roleController.js";

const router = express.Router();

router.post("/", VerifyToken, APIPermission("Addrole"), validateRequest(roleSchema, models.Role), createRole);
router.get("/", VerifyToken, APIPermission("Viewrole"), findAllRoles);
router.get("/:id",VerifyToken, APIPermission("Viewrole"), findRoleById);
router.put("/:id", VerifyToken, APIPermission("Updaterole"), validateUpdateRequest(roleSchema, models.Role), updateRole);
router.delete("/:id", VerifyToken, APIPermission("Deleterole"), deleteRole);

export default router;