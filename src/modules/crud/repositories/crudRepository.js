import { Op } from "sequelize";

export class CrudRepository {
  async create(model, payload, options = {}) {
    return model.create(payload, options);
  }

  async update(model, id, payload, options = {}) {
    await model.update(payload, { where: { id }, ...options });
    return model.findByPk(id, options);
  }

  async delete(model, id, options = {}) {
    return model.destroy({ where: { id }, ...options });
  }

  async findAllByIds(model, ids, options = {}) {
    return model.findAll({
      where: { id: { [Op.in]: ids } },
      ...options
    });
  }

  async deleteMany(model, ids, options = {}) {
    return model.destroy({
      where: { id: { [Op.in]: ids } },
      ...options
    });
  }

  async findById(model, id, options = {}) {
    return model.findByPk(id, options);
  }

  async findAndCount(model, queryOptions) {
    return model.findAndCountAll(queryOptions);
  }
}

export const crudRepository = new CrudRepository();
