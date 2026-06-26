import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { authorize } from "../../common/middleware/authorize.js";
import { MANAGE } from "../../common/constants/permissions.js";
import { jsonSettingsController } from "./controllers/jsonSettingsController.js";

const router = Router();

router.use(authenticate);

router.get(
  "/",
  authorize({ feature: MANAGE.jsonSettings.feature, businessPermission: MANAGE.jsonSettings.view }),
  (req, res, next) => jsonSettingsController.list(req, res, next)
);

router.get(
  "/:id",
  authorize({ feature: MANAGE.jsonSettings.feature, businessPermission: MANAGE.jsonSettings.view }),
  (req, res, next) => jsonSettingsController.findById(req, res, next)
);

router.put(
  "/:id",
  authorize({ feature: MANAGE.jsonSettings.feature, businessPermission: MANAGE.jsonSettings.update }),
  (req, res, next) => jsonSettingsController.update(req, res, next)
);

export default router;
