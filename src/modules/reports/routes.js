import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { authorize } from "../../common/middleware/authorize.js";
import { RUNTIME } from "../../common/constants/permissions.js";
import { reportController } from "./controllers/reportController.js";

const router = Router();

router.use(authenticate);

const viewReports = authorize({
  feature: RUNTIME.reports.feature,
  businessPermission: RUNTIME.reports.view
});

router.get("/", viewReports, (req, res, next) => reportController.list(req, res, next));

router.get(
  "/:id/filters/:filterId/options",
  viewReports,
  (req, res, next) => reportController.filterOptions(req, res, next)
);

router.get("/:id", viewReports, (req, res, next) => reportController.getById(req, res, next));

router.post("/:id/execute", viewReports, (req, res, next) => reportController.execute(req, res, next));

router.post("/:id/export", viewReports, (req, res, next) => reportController.export(req, res, next));

export default router;
