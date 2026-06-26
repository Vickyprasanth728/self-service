import { Router } from "express";
import { settingsController } from "./controllers/settingsController.js";

const router = Router();

router.get("/default", (req, res, next) => settingsController.defaultSettings(req, res, next));

export default router;
