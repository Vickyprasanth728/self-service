import { successResponse } from "../../../common/response/apiResponse.js";
import { crudService } from "../services/crudService.js";

export class CrudController {
  async create(req, res, next) {
    try {
      await crudService.create({
        tableName: req.params.table,
        payload: req.body,
        auth: req.auth
      });
      return res.status(201).json({
        success: true,
        message: "Record created successfully",
        // data
      });
    } catch (error) {
      return next(error);
    }
  }

  async update(req, res, next) {
    try {
      const data = await crudService.update({
        tableName: req.params.table,
        id: Number(req.params.id),
        payload: req.body,
        auth: req.auth
      });
      return successResponse(res, "Record updated successfully", data);
    } catch (error) {
      return next(error);
    }
  }

  async delete(req, res, next) {
    try {
      const result = await crudService.delete({
        tableName: req.params.table,
        id: req.params.id,
        auth: req.auth
      });
      const isMulti = result.count > 1;
      return successResponse(
        res,
        isMulti ? "Records deleted successfully" : "Record deleted successfully",
        { ids: result.ids, count: result.count }
      );
    } catch (error) {
      return next(error);
    }
  }

  async view(req, res, next) {
    try {
      const result = await crudService.view({
        tableName: req.params.table,
        query: req.query,
        auth: req.auth
      });
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }

  async viewById(req, res, next) {
    try {
      const result = await crudService.viewById({
        tableName: req.params.table,
        id: req.params.id,
        auth: req.auth
      });
      return res.status(200).json(result);
    } catch (error) {
      return next(error);
    }
  }
}

export const crudController = new CrudController();
