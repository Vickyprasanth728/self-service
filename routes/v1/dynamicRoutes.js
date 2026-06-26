import express from "express";
import { getController } from "../../controllers/controllerFactory.js";
import { validateDynamicRequest } from "../../middleware/validationMiddleware.js";
import { VerifyToken, APIPermissionMasters } from "../../middleware/authMiddleware.js";

const router = express.Router();

router.post("/:model", VerifyToken, APIPermissionMasters(), validateDynamicRequest, async (req, res, next) => {
  try {
    const controller = getController(req.params.model,req);
    return controller.create(req, res);
  } catch (error) {
    next(error);
  }
});

router.get("/:model",VerifyToken, APIPermissionMasters(), async (req, res, next) => {
  try {
    const controller = getController(req.params.model,req);
    return controller.findAll(req, res);
  } catch (error) {
    next(error);
  }
});

router.get("/:model/:id",VerifyToken, APIPermissionMasters(), async (req, res, next) => {
  try {
    const controller = getController(req.params.model,req);
    return controller.findById(req, res);
  } catch (error) {
    next(error);
  }
});

router.put("/:model/:id", VerifyToken, APIPermissionMasters(), validateDynamicRequest, async (req, res, next) => {
  try {
    const controller = getController(req.params.model,req);
    return controller.update(req, res);
  } catch (error) {
    next(error);
  }
});

router.delete("/:model/:id", VerifyToken, APIPermissionMasters(), async (req, res, next) => {
  try {
    const controller = getController(req.params.model,req);
    return controller.delete(req, res);
  } catch (error) {
    next(error);
  }
});


export default router;