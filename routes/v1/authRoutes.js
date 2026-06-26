import express from "express";
import { validateRequest } from "../../middleware/validationMiddleware.js";
import { VerifyToken } from "../../middleware/authMiddleware.js";
import * as models from "../../models/exportIndex.js";
import { Login, Logout, refreshToken } from "../../controllers/authController.js";


const router = express.Router();
router.post("/login", Login);
router.post("/logout", VerifyToken, Logout);
router.post("/refresh-token", refreshToken);
export default router;

