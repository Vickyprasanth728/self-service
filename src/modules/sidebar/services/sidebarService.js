import {
  InstituteSidebarSetting,
  Role,
  RoleFPermission,
  Sidebar,
  Terminal
} from "../../../models/index.js";
import { ROLE_NAMES } from "../../../common/constants/roles.js";

const SIDEBAR_ATTRIBUTES = [
  "id",
  "name",
  "icon",
  "parent_id",
  "fpermissions_id",
  "navigationtype",
  "flow",
  "route",
  "value"
];

const shapeSidebarNode = (node, terminalId) => {
  const navigationtype = node.navigationtype || "group";
  const shaped = {
    id: node.id,
    name: node.name,
    icon: node.icon,
    parent_id: node.parent_id,
    fpermissions_id: node.fpermissions_id,
    children: (node.children || []).map((child) => shapeSidebarNode(child, terminalId)),
    navigationtype,
    value: node.value ?? node.name,
    terminal_id: terminalId
  };

  if (navigationtype === "flow") {
    shaped.flow = node.flow ?? null;
  } else if (navigationtype === "route") {
    shaped.route = node.route ?? null;
  }

  return shaped;
};

const buildTreeFromFlat = (rows) => {
  const map = {};
  rows.forEach((row) => {
    map[row.id] = { ...row, children: [] };
  });

  const roots = [];
  rows.forEach((row) => {
    if (row.parent_id && map[row.parent_id]) {
      map[row.parent_id].children.push(map[row.id]);
    } else {
      roots.push(map[row.id]);
    }
  });

  return roots;
};

const mergeNodeWithOverride = (node, overrideMap, terminalId) => {
  const override = overrideMap[node.id] || {};
  const navigationtype = override.navigationtype ?? node.navigationtype ?? "group";
  const merged = {
    id: node.id,
    name: node.name,
    icon: node.icon,
    parent_id: node.parent_id,
    fpermissions_id: node.fpermissions_id,
    navigationtype,
    value: node.value ?? node.name,
    flow: override.flow ?? node.flow ?? null,
    route: override.route ?? node.route ?? null,
    children: (node.children || []).map((child) => mergeNodeWithOverride(child, overrideMap, terminalId))
  };

  return merged;
};

export class SidebarService {
  async isSuperAdminRole(roleId) {
    const role = await Role.findByPk(roleId, { attributes: ["id", "name", "issuperadmin"] });
    return Boolean(role?.issuperadmin || role?.name === ROLE_NAMES.SUPERADMIN);
  }

  async getPermittedFeatureIds(roleId) {
    const isSuper = await this.isSuperAdminRole(roleId);
    if (isSuper) {
      return null;
    }

    const links = await RoleFPermission.findAll({
      where: { role_id: roleId },
      attributes: ["fpermissions_id"]
    });

    return new Set(links.map((link) => Number(link.fpermissions_id)));
  }

  filterSidebarRowsByRole(allRows, permittedIds, isSuper) {
    if (isSuper) {
      return allRows;
    }

    if (!permittedIds?.size) {
      return [];
    }

    const byId = new Map(allRows.map((row) => [Number(row.id), row]));
    const includedIds = new Set();

    allRows.forEach((row) => {
      const featureId = row.fpermissions_id ? Number(row.fpermissions_id) : null;
      if (featureId && permittedIds.has(featureId)) {
        let current = row;
        while (current) {
          includedIds.add(Number(current.id));
          current = current.parent_id ? byId.get(Number(current.parent_id)) : null;
        }
      } else if (!featureId) {
        includedIds.add(Number(row.id));
      }
    });

    return allRows.filter((row) => includedIds.has(Number(row.id)));
  }

  async loadActiveSidebarRows() {
    return Sidebar.findAll({
      where: { status: true },
      attributes: SIDEBAR_ATTRIBUTES,
      order: [["id", "ASC"]]
    });
  }

  async loadInstituteOverrides({ instituteId, terminalId = null }) {
    if (!instituteId) {
      return {};
    }

    const issWhere = { institute_id: instituteId };
    if (terminalId != null) {
      issWhere.terminal_id = terminalId;
    }

    const overrides = await InstituteSidebarSetting.findAll({
      where: issWhere,
      attributes: ["sidebar_id", "navigationtype", "flow", "route", "terminal_id"]
    });

    return Object.fromEntries(overrides.map((row) => [Number(row.sidebar_id), row.toJSON()]));
  }

  async resolveDefaultTerminalId(instituteId) {
    if (!instituteId) {
      return null;
    }

    const terminal = await Terminal.findOne({
      where: { institute_id: instituteId, status: true },
      attributes: ["id"],
      order: [["id", "ASC"]]
    });

    return terminal ? Number(terminal.id) : null;
  }

  async getSidebarForRole({ roleId, instituteId = null, terminalId = null }) {
    const isSuper = await this.isSuperAdminRole(roleId);
    const permittedIds = isSuper ? null : await this.getPermittedFeatureIds(roleId);

    if (!isSuper && !permittedIds?.size) {
      return [];
    }

    const sidebarRows = await this.loadActiveSidebarRows();
    const plainRows = sidebarRows.map((row) => row.toJSON());
    const filteredRows = this.filterSidebarRowsByRole(plainRows, permittedIds, isSuper);
    const tree = buildTreeFromFlat(filteredRows);

    const resolvedTerminalId =
      terminalId != null ? Number(terminalId) : await this.resolveDefaultTerminalId(instituteId);
    const overrideMap = await this.loadInstituteOverrides({
      instituteId,
      terminalId: resolvedTerminalId
    });

    const mergedTree = tree.map((node) =>
      mergeNodeWithOverride(node, overrideMap, resolvedTerminalId)
    );

    return mergedTree.map((node) => shapeSidebarNode(node, resolvedTerminalId));
  }
}

export const sidebarService = new SidebarService();
