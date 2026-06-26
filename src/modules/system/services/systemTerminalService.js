import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { Institute } from "../../../models/index.js";
import { crudService } from "../../crud/services/crudService.js";

const parseInstituteId = (query) => {
  const rawInst = query.institute_id;
  const hasInst =
    rawInst !== undefined && rawInst !== null && String(rawInst).trim() !== "";

  if (!hasInst) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "institute_id is mandatory for this table"
    });
  }

  const instituteId = Number(rawInst);
  if (Number.isNaN(instituteId) || !Number.isInteger(instituteId) || instituteId < 1) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid institute_id"
    });
  }

  return instituteId;
};

const assertInstituteExists = async (instituteId) => {
  const institute = await Institute.findByPk(instituteId);
  if (!institute || !institute.status) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid institute_id"
    });
  }
};

export const listTerminals = async (query) => {
  const instituteId = parseInstituteId(query);
  await assertInstituteExists(instituteId);

  return crudService.view({
    tableName: "terminal",
    query: { ...query, institute_id: instituteId },
    auth: null,
    skipInstituteAccess: true
  });
};
