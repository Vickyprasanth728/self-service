import { Router } from "express";
import { authenticate } from "../../common/middleware/authenticate.js";
import { licenseController } from "./controllers/licenseController.js";
import { activationController } from "./controllers/activationController.js";

export const licenseRoutes = Router();
licenseRoutes.use(authenticate);
licenseRoutes.post("/new", (req, res) => licenseController.createNew(req, res));
licenseRoutes.post("/verify", (req, res) => licenseController.verify(req, res));
licenseRoutes.post("/renew", (req, res) => licenseController.renew(req, res));

export const activationRoutes = Router();
activationRoutes.use(authenticate);
activationRoutes.post("/checkStatus", (req, res) => activationController.checkStatus(req, res));
activationRoutes.post("/request", (req, res) => activationController.request(req, res));

export default licenseRoutes;
