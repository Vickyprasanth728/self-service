import { Router } from "express";
import { successResponse } from "../common/response/apiResponse.js";
import authRoutes from "../modules/auth/routes.js";
import { authenticate } from "../common/middleware/authenticate.js";
import { authorize } from "../common/middleware/authorize.js";
import { RUNTIME } from "../common/constants/permissions.js";
import crudRoutes from "../modules/crud/routes.js";
import dropdownRoutes from "../modules/dropdown/routes.js";
import configRoutes from "../modules/configs/routes.js";
import fpermissionsRoutes from "../modules/fpermissions/routes.js";
import jsonSettingsRoutes from "../modules/jsonsettings/routes.js";
import runtimeRoutes from "../modules/transactions/routes.js";
import dashboardRoutes from "../modules/dashboard/routes.js";
import reportRoutes from "../modules/reports/routes.js";
import finePaymentRoutes from "../modules/fine-payments/routes.js";
import systemRoutes from "../modules/system/routes.js";
import homeRoutes from "../modules/home/routes.js";
import settingsRoutes from "../modules/settings/routes.js";
import { licenseRoutes, activationRoutes } from "../modules/license/routes.js";
import { reportController } from "../modules/reports/controllers/reportController.js";
import uidRoutes from "../modules/uid/routes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/crud", crudRoutes);
router.use("/dropdown", dropdownRoutes);
router.use("/fpermissions", fpermissionsRoutes);
router.use("/config", configRoutes);
router.use("/business", configRoutes);
router.use("/jsonsettings", jsonSettingsRoutes);
router.use("/runtime", runtimeRoutes);
router.use("/system", systemRoutes);
router.use("/home", homeRoutes);
router.use("/settings", settingsRoutes);
router.use("/dashboard", dashboardRoutes);
router.use("/reports", reportRoutes);
router.use("/license", licenseRoutes);
router.use("/activation", activationRoutes);
router.use("/uid", uidRoutes);
router.use("/", finePaymentRoutes);

router.get(
  "/reportslist",
  authenticate,
  authorize({ feature: RUNTIME.reports.feature, businessPermission: RUNTIME.reports.view }),
  (req, res, next) => reportController.reportsList(req, res, next)
);

router.get("/isrunning", (_req, res) => {
  return successResponse(res, "Self Service backend is running", {
    service: "selfservice-backend",
    uptime: process.uptime()
  });
});

router.get(
  "/auth/me",
  authenticate,
  authorize({ feature: RUNTIME.dashboard.feature, businessPermission: RUNTIME.dashboard.view }),
  (req, res) =>
    successResponse(res, "Authenticated user context", {
      userid: req.auth.userid,
      role_id: req.auth.role_id,
      username: req.auth.username
    })
);

export default router;
