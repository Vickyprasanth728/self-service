import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { authorize } from "../../common/middleware/authorize.js";
import { RUNTIME } from "../../common/constants/permissions.js";
import { dashboardController } from "./controllers/dashboardController.js";

const router = Router();

router.use(authenticate);
router.use(
  authorize({ feature: RUNTIME.dashboard.feature, businessPermission: RUNTIME.dashboard.view })
);

router.get("/", (req, res, next) => dashboardController.overview(req, res, next));
router.get("/summary", (req, res, next) => dashboardController.summary(req, res, next));
router.get("/total-transactions", (req, res, next) =>
  dashboardController.totalTransactions(req, res, next)
);
router.get("/peak-activity", (req, res, next) => dashboardController.peakActivity(req, res, next));
router.get("/recent-issues", (req, res, next) => dashboardController.recentIssues(req, res, next));

export default router;
