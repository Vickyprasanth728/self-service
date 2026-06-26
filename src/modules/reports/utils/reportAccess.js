import { Institute, Role, UsersInstituteMap } from "../../../models/index.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { ROLE_NAMES } from "../../../common/constants/roles.js";

export const resolveInstituteId = async (rawInstituteId) => {
  const text = String(rawInstituteId ?? "").trim();
  if (!text) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "instituteId is mandatory"
    });
  }

  const numericId = Number(text);
  if (!Number.isNaN(numericId) && Number.isInteger(numericId) && numericId > 0) {
    return numericId;
  }

  const institute = await Institute.findOne({
    where: { name: text, status: true },
    attributes: ["id"]
  });
  if (!institute) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "instituteId is invalid"
    });
  }
  return Number(institute.id);
};

export const assertInstituteAccess = async (auth, instituteId) => {
  const role = await Role.findByPk(auth.role_id);
  if (role?.issuperadmin || role?.name === ROLE_NAMES.SUPERADMIN) {
    return;
  }

  const mapping = await UsersInstituteMap.findOne({
    where: { users_id: auth.userid, institute_id: instituteId }
  });
  if (!mapping) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "Unauthorized institute access"
    });
  }
};
