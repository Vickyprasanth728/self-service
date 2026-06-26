import express from "express";
import { validateRequest, validateUpdateRequest } from "../../middleware/validationMiddleware.js";
import { VerifyToken } from "../../middleware/authMiddleware.js";
import { userSchema } from "../../validation/schema.js"
import * as models from "../../models/exportIndex.js";
import {
  createUser,
  findAllUsers,
  findUserById,
  updateUser,
  deleteUser
} from "../../controllers/userController.js";
//import { attachInstitutes } from "../../middleware/attachInstitutes.js";

const router = express.Router();

router.post("/", VerifyToken, validateRequest(userSchema, models.User), createUser);
router.get("/",VerifyToken, findAllUsers);
router.get("/:id",VerifyToken, findUserById);
router.put("/:id", VerifyToken,  validateUpdateRequest(userSchema, models.User), updateUser);
router.delete("/:id", VerifyToken, deleteUser);

export default router;

