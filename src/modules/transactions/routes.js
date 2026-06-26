import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { authorize } from "../../common/middleware/authorize.js";
import { RUNTIME } from "../../common/constants/permissions.js";
import { runtimeController } from "./controllers/runtimeController.js";

const router = Router();

router.use(authenticate);
router.use(authorize({ feature: RUNTIME.issue.feature, businessPermission: RUNTIME.issue.view }));

router.post("/lookupuser", (req, res, next) => runtimeController.lookupUser(req, res, next));
router.post("/lookupitemtitle", (req, res, next) => runtimeController.lookupItem(req, res, next));
router.post("/checkoutitem", (req, res, next) => runtimeController.checkout(req, res, next));
router.post("/checkinitem", (req, res, next) => runtimeController.checkin(req, res, next));
router.post("/renewitem", (req, res, next) => runtimeController.renew(req, res, next));

export default router;
