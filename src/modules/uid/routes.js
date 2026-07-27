import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { authorize } from "../../common/middleware/authorize.js";
import { TAGGING } from "../../common/constants/permissions.js";
import { uidController } from "./controllers/uidController.js";

const router = Router();

router.use(authenticate);
router.use(authorize({ feature: TAGGING.feature, businessPermission: TAGGING.view }));

router.get("/:uid", (req, res, next) => uidController.validate(req, res, next));

export default router;
