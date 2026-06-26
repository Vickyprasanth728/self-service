import { Op } from "sequelize";
import { JsonSetting } from "../../../models/index.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

const MAX_LIMIT = 100;

const normalizePage = (query) => {
  const page = Number(query.page ?? 1);
  const pageSize = Number(query.pageSize ?? query.pagesize ?? 10);

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid page value"
    });
  }

  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > MAX_LIMIT) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `Invalid pageSize value. Allowed range: 1-${MAX_LIMIT}`
    });
  }

  return {
    page,
    pageSize,
    offset: (page - 1) * pageSize
  };
};

export class JsonSettingsService {
  async list(query = {}) {
    const { page, pageSize, offset } = normalizePage(query);
    const search = (query.search ?? "").trim();

    const where = {};
    if (search) {
      where[Op.or] = [
        { name: { [Op.like]: `%${search}%` } },
        { value: { [Op.like]: `%${search}%` } }
      ];
    }

    const { count, rows } = await JsonSetting.findAndCountAll({
      where,
      order: [["id", "ASC"]],
      limit: pageSize,
      offset
    });

    return {
      status: true,
      message: "JSON settings retrieved successfully",
      count,
      data: rows.map((row) => row.toJSON()),
      page,
      pageSize
    };
  }

  async findById(id) {
    const row = await JsonSetting.findByPk(id);
    if (!row) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "JSON settings not found"
      });
    }

    return row.toJSON();
  }

  async update(id, value, userId) {
    const row = await JsonSetting.findByPk(id);
    if (!row) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "JSON settings not found"
      });
    }

    if (value === undefined || value === null) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "value is required"
      });
    }

    await row.update({
      value: String(value),
      lastmodifiedat: new Date(),
      lastmodifiedby: userId
    });

    return row.toJSON();
  }
}

export const jsonSettingsService = new JsonSettingsService();
