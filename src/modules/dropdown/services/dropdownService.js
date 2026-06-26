import { Institute, UsersInstituteMap, Role, FPermission, BPermission } from "../../../models/index.js";
import { ROLE_NAMES } from "../../../common/constants/roles.js";
import { resolveListAccessMode } from "../../crud/utils/listAccessScope.js";
import { Op } from "sequelize";

const buildHierarchy = (items) => {
  const map = new Map(
    items.map((item) => [Number(item.id), { id: item.id, name: item.name, children: [] }])
  );
  const roots = [];

  items.forEach((item) => {
    const node = map.get(Number(item.id));
    if (item.parent_id && map.has(Number(item.parent_id))) {
      map.get(Number(item.parent_id)).children.push(node);
    } else {
      roots.push(node);
    }
  });
  return roots;
};

export class DropdownService {
  async institutes(auth) {
    const role = await Role.findByPk(auth.role_id);
    if (role?.issuperadmin || role?.name === ROLE_NAMES.SUPERADMIN) {
      const rows = await Institute.findAll({
        where: { status: true },
        attributes: ["id", "name"],
        order: [["name", "ASC"]]
      });
      return rows.map((row) => row.toJSON());
    }

    const mappings = await UsersInstituteMap.findAll({
      where: { users_id: auth.userid },
      include: [{ model: Institute, required: true, where: { status: true }, attributes: ["id", "name"] }],
      attributes: ["id"]
    });
    return mappings.map((item) => item.institute.toJSON());
  }

  async roles(auth) {
    const role = await Role.findByPk(auth.role_id);
    const where = { status: true };
    const accessMode = resolveListAccessMode(role);

    if (accessMode === "all") {
      // Superadmin — all active roles
    } else if (accessMode === "admin") {
      where.issuperadmin = false;
      where.name = { [Op.ne]: ROLE_NAMES.SUPERADMIN };
    } else {
      where.id = Number(auth.role_id);
    }

    const rows = await Role.findAll({
      where,
      attributes: ["id", "name"],
      order: [["name", "ASC"]]
    });
    return rows.map((row) => row.toJSON());
  }

  async featurePermissions() {
    const rows = await FPermission.findAll({
      where: { status: true },
      attributes: ["id", "name", "parent_id"],
      order: [["id", "ASC"]]
    });
    return buildHierarchy(rows.map((row) => row.toJSON()));
  }

  async businessPermissions() {
    const rows = await BPermission.findAll({
      where: { status: true },
      attributes: ["id", "name"],
      order: [["name", "ASC"]]
    });
    return rows.map((row) => row.toJSON());
  }
}

export const dropdownService = new DropdownService();
