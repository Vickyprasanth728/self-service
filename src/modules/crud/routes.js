import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { crudController } from "./controllers/crudController.js";
import { checkCrudPermission } from "./services/crudPermissionService.js";
import { maybeHandleUserMultipart } from "./middleware/userMultipart.js";

const router = Router();

router.use(authenticate);
router.use("/:table", checkCrudPermission);

router.get("/:table/:id", (req, res, next) => crudController.viewById(req, res, next));
router.get("/:table", (req, res, next) => crudController.view(req, res, next));
router.post("/:table", maybeHandleUserMultipart((req, res, next) => crudController.create(req, res, next)));
router.put("/:table/:id", maybeHandleUserMultipart((req, res, next) => crudController.update(req, res, next)));
router.delete("/:table/:id", (req, res, next) => crudController.delete(req, res, next));

export default router;