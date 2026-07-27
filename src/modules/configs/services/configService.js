import {
  BusinessInstitute,
  BusinessSetting,
  ErrorDetail,
  FlowConfig,
  Institute,
  InstituteErrorMap,
  InstituteSidebarSetting,
  Role,
  RoleFPermission,
  ScreenConfig,
  Sidebar,
  Terminal,
  UsersInstituteMap
} from "../../../models/index.js";
import { sidebarService } from "../../sidebar/services/sidebarService.js";
import { sequelize } from "../../../config/database.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { ROLE_NAMES } from "../../../common/constants/roles.js";
import { assertValidCommunicationType } from "../../../integrations/lms/settings/communicationType.js";
import { formatBusinessInstituteStoredValue } from "../../../common/utils/businessSettingValue.js";
import { invalidateRuntimeConfigCaches } from "../../../integrations/runtime/invalidateRuntimeConfigCaches.js";

const mustBeValidInstituteId = async (instituteId) => {
  if (!instituteId || Number.isNaN(Number(instituteId))) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "institute_id is mandatory"
    });
  }
  const institute = await Institute.findByPk(instituteId);
  if (!institute || !institute.status) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Institute not found"
    });
  }
};

const buildTreeFromFlat = (items) => {
  const map = {};
  items.forEach((item) => {
    map[item.id] = { ...item, children: [] };
  });
  const roots = [];
  items.forEach((item) => {
    if (item.parent_id && map[item.parent_id]) {
      map[item.parent_id].children.push(map[item.id]);
    } else {
      roots.push(map[item.id]);
    }
  });
  return roots;
};

const parseOptionalPagination = (pageRaw, pageSizeRaw) => {
  const page = pageRaw != null && pageRaw !== "" ? parseInt(String(pageRaw), 10) : null;
  const pageSize =
    pageSizeRaw != null && pageSizeRaw !== "" ? parseInt(String(pageSizeRaw), 10) : null;
  if (page && pageSize && page > 0 && pageSize > 0) {
    return { limit: pageSize, offset: (page - 1) * pageSize };
  }
  return null;
};

const parseIfStringifiedJson = (value) => {
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === "object") {
    return value;
  }
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const castSettingsValue = (value, dataType) => {
  if (value === null || value === undefined) {
    return null;
  }
  const normalized = String(dataType ?? "").toLowerCase();
  if (normalized === "number") {
    return Number(value);
  }
  if (normalized === "json") {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
};

const normalizeConfigValueForStorage = (value) => {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  return JSON.stringify(value);
};

export class ConfigService {
  async isSuperAdmin(auth) {
    const role = await Role.findByPk(auth.role_id);
    return Boolean(role?.issuperadmin || role?.name === ROLE_NAMES.SUPERADMIN);
  }

  async assertTerminalBelongsToInstitute(instituteId, terminalId) {
    const term = await Terminal.findByPk(terminalId);
    if (!term || Number(term.institute_id) !== Number(instituteId)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Invalid terminal_id for institute"
      });
    }
  }

  async assertInstituteAccess({ auth, instituteId }) {
    await mustBeValidInstituteId(instituteId);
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
  }

  async getBusinessSettings({
    auth,
    instituteId,
    terminalId = null,
    businessSettingId = null,
    page = null,
    pageSize = null
  }) {
    await this.assertInstituteAccess({ auth, instituteId });
    if (terminalId != null) {
      await this.assertTerminalBelongsToInstitute(instituteId, terminalId);
    }

    const terminalFilter =
      terminalId != null ? "AND bi.terminal_id = :terminalId" : "";

    const idFilter = businessSettingId ? "AND bs.id = :filterBusinessId" : "";

    let query = `
        WITH RECURSIVE settings_tree AS (
          SELECT
            bs.id,
            bs.name,
            bs.value        AS default_value,
            bs.data_type,
            bs.options,
            bs.parent_id,
            bi.value        AS institute_value,
            bi.id           AS mapping_id,
            bi.terminal_id,
            i.name          AS institute_name,
            0               AS level
          FROM businesssettings bs
          LEFT JOIN businessinstitute bi
            ON bs.id = bi.business_id
            AND bi.institute_id = :instituteId
            ${terminalFilter}
          LEFT JOIN institute i
            ON i.id = :instituteId
          WHERE bs.parent_id IS NULL
            AND bs.status = 1
            ${idFilter}

          UNION ALL

          SELECT
            child.id,
            child.name,
            child.value     AS default_value,
            child.data_type,
            child.options,
            child.parent_id,
            bi.value        AS institute_value,
            bi.id           AS mapping_id,
            bi.terminal_id,
            i.name          AS institute_name,
            st.level + 1
          FROM businesssettings child
          INNER JOIN settings_tree st ON child.parent_id = st.id
          LEFT JOIN businessinstitute bi
            ON child.id = bi.business_id
            AND bi.institute_id = :instituteId
            ${terminalFilter}
          LEFT JOIN institute i
            ON i.id = :instituteId
          WHERE child.status = 1
        )
        SELECT * FROM settings_tree
        ORDER BY level, parent_id, id
      `;

    const pagination = parseOptionalPagination(page, pageSize);
    if (pagination) {
      query += ` LIMIT :limit OFFSET :offset`;
    }

    const replacements = { instituteId };
    if (terminalId != null) {
      replacements.terminalId = terminalId;
    }
    if (businessSettingId) {
      replacements.filterBusinessId = Number(businessSettingId);
    }
    if (pagination) {
      replacements.limit = pagination.limit;
      replacements.offset = pagination.offset;
    }

    const [rows] = await sequelize.query(query, { replacements });

    const mappedIds = new Set(
      rows.filter((row) => row.mapping_id !== null).map((row) => row.id)
    );
    const filtered = rows.filter((row) =>
      row.parent_id === null
        ? mappedIds.has(row.id)
        : mappedIds.has(row.id) && mappedIds.has(row.parent_id)
    );

    const parsed = filtered.map((row) => ({
      id: row.id,
      autoid: row.mapping_id,
      name: row.name,
      data_type: row.data_type,
      ...(String(row.data_type ?? "").toLowerCase() === "options" && {
        options: row.options
      }),
      parent_id: row.parent_id,
      level: row.level,
      institute_name: row.institute_name,
      terminal_id: row.terminal_id,
      default_value: row.default_value,
      institute_value: row.institute_value,
      value:
        row.institute_value !== null && row.institute_value !== undefined
          ? row.institute_value
          : row.default_value
    }));

    return buildTreeFromFlat(parsed);
  }

  async getSidebar({
    auth,
    instituteId,
    terminalId = null,
    issRecordId = null
  }) {
    await this.assertInstituteAccess({ auth, instituteId });
    if (terminalId != null) {
      await this.assertTerminalBelongsToInstitute(instituteId, terminalId);
    }

    if (issRecordId) {
      const issRecord = await InstituteSidebarSetting.findOne({
        where: { id: Number(issRecordId), institute_id: instituteId },
        attributes: ["terminal_id"]
      });
      if (!issRecord) {
        throw new AppError({
          statusCode: 404,
          code: ERROR_CODES.NOT_FOUND,
          message: "Institute sidebar setting not found"
        });
      }
      return sidebarService.getSidebarForRole({
        roleId: auth.role_id,
        instituteId,
        terminalId: issRecord.terminal_id ?? terminalId
      });
    }

    return sidebarService.getSidebarForRole({
      roleId: auth.role_id,
      instituteId,
      terminalId
    });
  }

  async getScreenConfigs({
    auth,
    instituteId,
    terminalId = null,
    recordId = null,
    page = null,
    pageSize = null
  }) {
    await this.assertInstituteAccess({ auth, instituteId });
    if (terminalId != null) {
      await this.assertTerminalBelongsToInstitute(instituteId, terminalId);
    }

    let query = `
      SELECT sc.id, sc.value, sc.terminal_id, i.name AS institute_name
      FROM screenconfig sc
      LEFT JOIN institute i ON i.id = sc.institute_id
      WHERE sc.institute_id = :instituteId
    `;

    if (recordId) {
      query += " AND sc.id = :recordId";
    }
    if (terminalId != null) {
      query += " AND sc.terminal_id = :terminalId";
    }
    query += " ORDER BY sc.id ASC";

    const pagination = parseOptionalPagination(page, pageSize);
    if (pagination) {
      query += " LIMIT :limit OFFSET :offset";
    }

    const replacements = { instituteId };
    if (recordId) {
      replacements.recordId = Number(recordId);
    }
    if (terminalId != null) {
      replacements.terminalId = terminalId;
    }
    if (pagination) {
      replacements.limit = pagination.limit;
      replacements.offset = pagination.offset;
    }

    const [rows] = await sequelize.query(query, { replacements });
    return rows.map((row) => ({
      id: row.id,
      value: parseIfStringifiedJson(row.value),
      terminal_id: row.terminal_id,
      institute_name: row.institute_name
    }));
  }

  async getFlowConfigs({
    auth,
    instituteId,
    terminalId = null,
    recordId = null,
    page = null,
    pageSize = null
  }) {
    await this.assertInstituteAccess({ auth, instituteId });
    if (terminalId != null) {
      await this.assertTerminalBelongsToInstitute(instituteId, terminalId);
    }

    let query = `
      SELECT fc.id, fc.value, fc.terminal_id, i.name AS institute_name
      FROM flowconfig fc
      LEFT JOIN institute i ON i.id = fc.institute_id
      WHERE fc.institute_id = :instituteId
    `;

    if (recordId) {
      query += " AND fc.id = :recordId";
    }
    if (terminalId != null) {
      query += " AND fc.terminal_id = :terminalId";
    }
    query += " ORDER BY fc.id ASC";

    const pagination = parseOptionalPagination(page, pageSize);
    if (pagination) {
      query += " LIMIT :limit OFFSET :offset";
    }

    const replacements = { instituteId };
    if (recordId) {
      replacements.recordId = Number(recordId);
    }
    if (terminalId != null) {
      replacements.terminalId = terminalId;
    }
    if (pagination) {
      replacements.limit = pagination.limit;
      replacements.offset = pagination.offset;
    }

    const [rows] = await sequelize.query(query, { replacements });
    return rows.map((row) => ({
      id: row.id,
      value: parseIfStringifiedJson(row.value),
      terminal_id: row.terminal_id,
      institute_name: row.institute_name
    }));
  }

  async getSettingsConfig({
    auth,
    instituteId,
    terminalId = null,
    page = null,
    pageSize = null
  }) {
    await this.assertInstituteAccess({ auth, instituteId });
    if (terminalId != null) {
      await this.assertTerminalBelongsToInstitute(instituteId, terminalId);
    }

    let query = `
      SELECT
        bi.institute_id,
        bi.value,
        bs.id AS setting_id,
        bs.name,
        bs.data_type,
        bs.parent_id,
        parent.name AS parent_name
      FROM businessinstitute bi
      INNER JOIN businesssettings bs ON bs.id = bi.business_id
      LEFT JOIN businesssettings parent ON parent.id = bs.parent_id
      WHERE bi.institute_id = :instituteId
        AND bs.status = 1
    `;

    if (terminalId != null) {
      query += " AND bi.terminal_id = :terminalId";
    }
    query += " ORDER BY COALESCE(bs.parent_id, bs.id) ASC, bs.id ASC";

    const pagination = parseOptionalPagination(page, pageSize);
    if (pagination) {
      query += " LIMIT :limit OFFSET :offset";
    }

    const replacements = { instituteId };
    if (terminalId != null) {
      replacements.terminalId = terminalId;
    }
    if (pagination) {
      replacements.limit = pagination.limit;
      replacements.offset = pagination.offset;
    }

    const [rows] = await sequelize.query(query, { replacements });
    if (!rows.length) {
      return [];
    }

    // "Settings" root is exposed as lowercase "settings"; other roots keep their name
    const toGroupKey = (parentName) =>
      parentName === "Settings" ? "settings" : parentName;

    const result = {};
    rows.forEach((row) => {
      if (!result[row.institute_id]) {
        result[row.institute_id] = {};
      }

      // Root group row — ensure the group key exists at top level
      if (row.parent_id === null) {
        const groupKey = toGroupKey(row.name);
        if (!result[row.institute_id][groupKey]) {
          result[row.institute_id][groupKey] = {};
        }
        return;
      }

      // Child setting — nest under parent group key (settings, Reader_Settings, …)
      if (!row.parent_name) {
        return;
      }

      const groupKey = toGroupKey(row.parent_name);
      if (!result[row.institute_id][groupKey]) {
        result[row.institute_id][groupKey] = {};
      }

      result[row.institute_id][groupKey][row.name] = castSettingsValue(
        row.value,
        row.data_type
      );
    });

    return Object.values(result);
  }

  async listScreenConfigsLegacy({ auth, instituteId = null, terminalId = null }) {
    const isSuper = await this.isSuperAdmin(auth);
    if (instituteId != null) {
      await this.assertInstituteAccess({ auth, instituteId });
      if (terminalId != null) {
        await this.assertTerminalBelongsToInstitute(instituteId, terminalId);
      }
    }

    const where = {};
    if (instituteId != null) {
      where.institute_id = instituteId;
      if (terminalId != null) {
        where.terminal_id = terminalId;
      }
    } else if (!isSuper) {
      return {
        status: true,
        message: "ScreenConfig retrieved successfully",
        count: 0,
        data: []
      };
    }

    const { count, rows } = await ScreenConfig.findAndCountAll({
      where,
      attributes: ["id", "institute_id", "terminal_id", "value"],
      order: [["id", "ASC"]]
    });

    return {
      status: true,
      message: "ScreenConfig retrieved successfully",
      count,
      data: rows.map((row) => ({
        id: row.id,
        institute_id: row.institute_id,
        terminal_id: row.terminal_id,
        value: row.value === "" ? "" : row.value ?? null
      }))
    };
  }

  async listFlowConfigsLegacy({ auth, instituteId = null, terminalId = null }) {
    const isSuper = await this.isSuperAdmin(auth);
    if (instituteId != null) {
      await this.assertInstituteAccess({ auth, instituteId });
      if (terminalId != null) {
        await this.assertTerminalBelongsToInstitute(instituteId, terminalId);
      }
    }

    const where = {};
    if (instituteId != null) {
      where.institute_id = instituteId;
      if (terminalId != null) {
        where.terminal_id = terminalId;
      }
    } else if (!isSuper) {
      return {
        status: true,
        message: "FlowConfig retrieved successfully",
        count: 0,
        data: []
      };
    }

    const { count, rows } = await FlowConfig.findAndCountAll({
      where,
      attributes: ["id", "institute_id", "terminal_id", "value"],
      order: [["id", "ASC"]]
    });

    return {
      status: true,
      message: "FlowConfig retrieved successfully",
      count,
      data: rows.map((row) => ({
        id: row.id,
        institute_id: row.institute_id,
        terminal_id: row.terminal_id,
        value: row.value === "" ? "" : row.value ?? null
      }))
    };
  }

  async listInstituteErrorMappingsLegacy({ auth, instituteId, terminalId }) {
    await this.assertInstituteAccess({ auth, instituteId });
    await this.assertTerminalBelongsToInstitute(instituteId, terminalId);

    const rows = await InstituteErrorMap.findAll({
      where: { institute_id: instituteId, terminal_id: terminalId },
      include: [
        {
          model: ErrorDetail,
          required: false,
          attributes: ["id", "code", "name"]
        }
      ],
      order: [["error_id", "ASC"]]
    });

    const data = rows.map((row) => ({
      id: row.id,
      code: row.errordetail?.code ?? null,
      value: row.value ?? null
    }));

    return {
      status: true,
      message: "Error mappings retrieved successfully",
      count: data.length,
      data
    };
  }

  async listInstituteSidebarSettingsLegacy({ auth, instituteId, terminalId }) {
    await this.assertInstituteAccess({ auth, instituteId });
    await this.assertTerminalBelongsToInstitute(instituteId, terminalId);

    const rows = await InstituteSidebarSetting.findAll({
      where: { institute_id: instituteId, terminal_id: terminalId },
      include: [
        {
          model: Sidebar,
          required: false,
          attributes: ["name", "icon", "parent_id"]
        }
      ],
      attributes: ["id", "navigationtype", "value", "terminal_id", "route", "flow"],
      order: [["id", "ASC"]]
    });

    const data = rows.map((row) => {
      const mapped = {
        id: row.id,
        name: row.sidebar?.name ?? row.name ?? null,
        icon: row.sidebar?.icon ?? null,
        parent_id: row.sidebar?.parent_id ?? null,
        fpermission_id: null,
        status: null,
        navigationtype: row.navigationtype,
        value: row.value,
        terminal_id: row.terminal_id
      };

      if (row.navigationtype === "route") {
        mapped.route = row.route ?? null;
      }
      if (row.navigationtype === "flow") {
        mapped.flow = row.flow ?? null;
      }

      return mapped;
    });

    return {
      status: true,
      message: "Sidebar settings retrieved successfully",
      count: data.length,
      data
    };
  }

  resolveNavigationPayload(input) {
    const navigationtype = input.navigationtype;
    if (!navigationtype) {
      return {};
    }
    if (!["group", "route", "flow"].includes(navigationtype)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "navigationtype must be one of group, route, flow"
      });
    }
    if (navigationtype === "group") {
      return { navigationtype, route: null, flow: null };
    }
    if (navigationtype === "route") {
      return {
        navigationtype,
        route: input.route ?? null,
        flow: null
      };
    }
    return {
      navigationtype,
      flow: input.flow ?? null,
      route: null
    };
  }

  async updateControlBusinesssettings({ data = [], lastmodifiedby }) {
    if (!Array.isArray(data) || data.length === 0) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Invalid request body"
      });
    }

    await sequelize.transaction(async (transaction) => {
      for (const parent of data) {
        const parentId = Number(parent.parent_id);
        const children = Array.isArray(parent.children) ? parent.children : [];

        const parentExists = await BusinessSetting.findByPk(parentId, { transaction });
        if (!parentExists) {
          throw new AppError({
            statusCode: 400,
            code: ERROR_CODES.VALIDATION_ERROR,
            message: `parent_id ${parent.parent_id} Not Found`
          });
        }

        for (const child of children) {
          const target = await BusinessInstitute.findByPk(child.id, { transaction });
          if (!target) {
            throw new AppError({
              statusCode: 400,
              code: ERROR_CODES.VALIDATION_ERROR,
              message: `Invalid businessinstitute id ${child.id}`
            });
          }

          const settingMeta = await BusinessSetting.findByPk(target.business_id, {
            attributes: ["name", "data_type"],
            transaction
          });
          if (settingMeta?.name === "communicationType") {
            const check = assertValidCommunicationType(child.value, {
              field: "communicationType"
            });
            if (check && !check.valid) {
              throw new AppError({
                statusCode: 400,
                code: ERROR_CODES.VALIDATION_ERROR,
                message: check.message
              });
            }
            if (check?.value) {
              child.value = check.value;
            }
          }

          const storedValue = formatBusinessInstituteStoredValue(
            child.value,
            settingMeta?.data_type
          );

          await BusinessInstitute.update(
            {
              value: storedValue,
              lastmodifiedat: new Date(),
              lastmodifiedby
            },
            {
              where: { id: child.id },
              transaction
            }
          );
        }
      }
    });

    // Apply new server_timeout / other runtime settings on the next request.
    invalidateRuntimeConfigCaches();
  }

  async updateControlISS({ data = [], lastmodifiedby }) {
    if (!Array.isArray(data) || data.length === 0) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Invalid request body"
      });
    }

    await sequelize.transaction(async (transaction) => {
      for (const item of data) {
        const existing = await InstituteSidebarSetting.findByPk(item.id, { transaction });
        if (!existing) {
          throw new AppError({
            statusCode: 400,
            code: ERROR_CODES.VALIDATION_ERROR,
            message: `Invalid institutesidebarsettings id ${item.id}`
          });
        }
        const navigationResolved = this.resolveNavigationPayload(item);
        const updateFields = {
          lastmodifiedat: new Date(),
          lastmodifiedby
        };
        if (item.value !== undefined) {
          updateFields.value = item.value;
        }
        if (item.route !== undefined && !navigationResolved.navigationtype) {
          updateFields.route = item.route;
          updateFields.flow = null;
        }
        if (item.flow !== undefined && !navigationResolved.navigationtype) {
          updateFields.flow = item.flow;
          updateFields.route = null;
        }
        Object.assign(updateFields, navigationResolved);

        await InstituteSidebarSetting.update(updateFields, {
          where: { id: item.id },
          transaction
        });
      }
    });
  }

  async updateControlInsErrMap({ data = [], lastmodifiedby }) {
    if (!Array.isArray(data) || data.length === 0) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Invalid request body"
      });
    }
    await sequelize.transaction(async (transaction) => {
      for (const item of data) {
        const existing = await InstituteErrorMap.findByPk(item.id, { transaction });
        if (!existing) {
          throw new AppError({
            statusCode: 400,
            code: ERROR_CODES.VALIDATION_ERROR,
            message: `Invalid instituteerrormap id ${item.id}`
          });
        }
        await InstituteErrorMap.update(
          {
            value: item.value,
            lastmodifiedat: new Date(),
            lastmodifiedby
          },
          {
            where: { id: item.id },
            transaction
          }
        );
      }
    });
  }

  async updateScopedScreenConfig({ auth, id, instituteId, terminalId, value, lastmodifiedby }) {
    if (!id || Number.isNaN(Number(id))) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Invalid screenconfig id"
      });
    }
    if (terminalId == null) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "institute_terminal_id or terminal_id is required"
      });
    }
    if (value === undefined) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "value is required"
      });
    }

    await this.assertInstituteAccess({ auth, instituteId });
    await this.assertTerminalBelongsToInstitute(instituteId, terminalId);

    const existing = await ScreenConfig.findOne({
      where: {
        id: Number(id),
        institute_id: instituteId,
        terminal_id: terminalId
      }
    });

    if (!existing) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `Invalid screenconfig id ${id} for institute/terminal`
      });
    }

    await ScreenConfig.update(
      {
        value: normalizeConfigValueForStorage(value),
        lastmodifiedat: new Date(),
        lastmodifiedby
      },
      {
        where: {
          id: Number(id),
          institute_id: instituteId,
          terminal_id: terminalId
        }
      }
    );
  }

  async updateScopedFlowConfig({ auth, id, instituteId, terminalId, value, lastmodifiedby }) {
    if (!id || Number.isNaN(Number(id))) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Invalid flowconfig id"
      });
    }
    if (terminalId == null) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "institute_terminal_id or terminal_id is required"
      });
    }
    if (value === undefined) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "value is required"
      });
    }

    await this.assertInstituteAccess({ auth, instituteId });
    await this.assertTerminalBelongsToInstitute(instituteId, terminalId);

    const existing = await FlowConfig.findOne({
      where: {
        id: Number(id),
        institute_id: instituteId,
        terminal_id: terminalId
      }
    });

    if (!existing) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `Invalid flowconfig id ${id} for institute/terminal`
      });
    }

    await FlowConfig.update(
      {
        value: normalizeConfigValueForStorage(value),
        lastmodifiedat: new Date(),
        lastmodifiedby
      },
      {
        where: {
          id: Number(id),
          institute_id: instituteId,
          terminal_id: terminalId
        }
      }
    );
  }
}

export const configService = new ConfigService();
