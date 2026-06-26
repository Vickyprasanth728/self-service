import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { authorize } from "../../common/middleware/authorize.js";
import { configController } from "./controllers/configController.js";
import { controlSettingsAuth } from "./controlSettingsPermissions.js";

const router = Router();

router.use(authenticate);

router.get(
  "/business-settings",
  authorize(controlSettingsAuth.businessSettings.view),
  (req, res, next) => configController.businessSettings(req, res, next)
);
router.get(
  "/sidebar",
  authorize(controlSettingsAuth.sidebar.view),
  (req, res, next) => configController.sidebar(req, res, next)
);
router.get(
  "/screen",
  authorize(controlSettingsAuth.screen.view),
  (req, res, next) => configController.screen(req, res, next)
);
router.get(
  "/flow",
  authorize(controlSettingsAuth.flow.view),
  (req, res, next) => configController.flow(req, res, next)
);
router.get(
  "/settings",
  authorize(controlSettingsAuth.permissions.view),
  (req, res, next) => configController.settings(req, res, next)
);

router.get(
  "/get_business_settings",
  authorize(controlSettingsAuth.businessSettings.view),
  (req, res, next) => configController.businessSettings(req, res, next)
);
router.get(
  "/get_sidebar",
  authorize(controlSettingsAuth.sidebar.view),
  (req, res, next) => configController.sidebar(req, res, next)
);
router.get(
  "/get_screen_config",
  authorize(controlSettingsAuth.screen.view),
  (req, res, next) => configController.screen(req, res, next)
);
router.get(
  "/get_flow_config",
  authorize(controlSettingsAuth.flow.view),
  (req, res, next) => configController.flow(req, res, next)
);
router.get(
  "/get_settings_config",
  authorize(controlSettingsAuth.permissions.view),
  (req, res, next) => configController.settings(req, res, next)
);
router.get(
  "/screenconfig",
  authorize(controlSettingsAuth.screen.view),
  (req, res, next) => configController.legacyScreenConfig(req, res, next)
);
router.get(
  "/flowconfig",
  authorize(controlSettingsAuth.flow.view),
  (req, res, next) => configController.legacyFlowConfig(req, res, next)
);
router.get(
  "/instituteerrormap",
  authorize(controlSettingsAuth.instituteErrorMap.view),
  (req, res, next) => configController.legacyInstituteErrorMap(req, res, next)
);
router.get(
  "/institutesidebarsettings",
  authorize(controlSettingsAuth.instituteSidebarSettings.view),
  (req, res, next) => configController.legacyInstituteSidebarSettings(req, res, next)
);

router.put(
  "/business-settings/control",
  authorize(controlSettingsAuth.businessSettings.edit),
  (req, res, next) => configController.updateControlBusinesssettings(req, res, next)
);
router.put(
  "/institutesidebarsettings",
  authorize(controlSettingsAuth.instituteSidebarSettings.edit),
  (req, res, next) => configController.updateControlISS(req, res, next)
);
router.put(
  "/instituteerrormap",
  authorize(controlSettingsAuth.instituteErrorMap.edit),
  (req, res, next) => configController.updateControlInsErrMap(req, res, next)
);
router.put(
  "/screenconfig/:id",
  authorize(controlSettingsAuth.screen.edit),
  (req, res, next) => configController.updateScreenConfig(req, res, next)
);
router.put(
  "/flowconfig/:id",
  authorize(controlSettingsAuth.flow.edit),
  (req, res, next) => configController.updateFlowConfig(req, res, next)
);

export default router;
