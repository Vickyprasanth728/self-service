import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { homeController } from "./controllers/homeController.js";

const router = Router();

router.use(authenticate);

router.post("/topusers", (req, res, next) => homeController.topUsers(req, res, next));
router.post("/newarrivals", (req, res, next) => homeController.newArrivals(req, res, next));

export default router;
