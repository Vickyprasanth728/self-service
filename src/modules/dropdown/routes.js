import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { authorize } from "../../common/middleware/authorize.js";
import { MANAGE } from "../../common/constants/permissions.js";
import { dropdownController } from "./controllers/dropdownController.js";

const router = Router();

router.use(authenticate);
router.use(
  authorize({ feature: MANAGE.permission.feature, businessPermission: MANAGE.permission.view })
);

router.get("/institute", (req, res, next) => dropdownController.institute(req, res, next));
router.get("/roles", (req, res, next) => dropdownController.roles(req, res, next));
router.get("/fpermissions", (req, res, next) => dropdownController.fpermissions(req, res, next));
router.get("/bpermissions", (req, res, next) => dropdownController.bpermissions(req, res, next));

export default router;
