import { authorize } from "../../../common/middleware/authorize.js";
import { getTableConfig, normalizeCrudTableName } from "../config/tableRegistry.js";
import { getCrudPermission } from "../config/crudPermissionMap.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

export const checkCrudPermission = async (req, res, next) => {
  const table = normalizeCrudTableName(req.params.table);
  const config = getTableConfig(table);
  if (!config) {
    return next(
      new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: `CRUD is not enabled for table '${req.params.table}'`
      })
    );
  }

  const permission = getCrudPermission(table, req.method);
  if (!permission) {
    return next(
      new AppError({
        statusCode: 405,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `Method '${req.method}' not allowed`
      })
    );
  }

  return authorize({
    feature: permission.feature,
    businessPermission: permission.businessPermission
  })(req, res, next);
};
