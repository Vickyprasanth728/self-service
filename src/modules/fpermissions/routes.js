import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { authorize } from "../../common/middleware/authorize.js";
import { MANAGE } from "../../common/constants/permissions.js";
import { fpermissionsController } from "./controllers/fpermissionsController.js";

const router = Router();

router.use(authenticate);
router.use(
  authorize({ feature: MANAGE.permission.feature, businessPermission: MANAGE.permission.view })
);

router.get("/nested", (req, res, next) => fpermissionsController.nested(req, res, next));

export default router;
