import express from "express";
import { VerifyToken } from "../../middleware/authMiddleware.js";
import { getRoles } from "../../controllers/dropDownController.js";

const router = express.Router();

router.get("/roles", VerifyToken, getRoles);
 
export default router;