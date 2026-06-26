import { Router } from "express";
import { login, logout, refresh, forgotPassword, resetPassword } from "./controllers/authController.js";
import { loginRateLimit } from "./middleware/loginRateLimit.js";
import { forgotPasswordRateLimit } from "./middleware/forgotPasswordRateLimit.js";
import { authenticate } from "../../common/middleware/authenticate.js";

const router = Router();

router.post("/login", loginRateLimit, login);
router.post("/forgot-password", forgotPasswordRateLimit, forgotPassword);
router.post("/reset-password", forgotPasswordRateLimit, resetPassword);
router.post("/refresh", refresh);
router.post("/logout", authenticate, logout);
export default router;
