import { Router } from "express";
import { systemController } from "./controllers/systemController.js";

const router = Router();

router.get("/terminal", (req, res, next) => systemController.listTerminals(req, res, next));

export default router;
