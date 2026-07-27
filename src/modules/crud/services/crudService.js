import { Op } from "sequelize";
import bcrypt from "bcrypt";
import { sequelize } from "../../../config/database.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { validateInsertPayload, validateUpdatePayload } from "../../../common/validators/cve/index.js";
import { getTableConfig, normalizeCrudTableName } from "../config/tableRegistry.js";
import { deleteStoredUserImage } from "../utils/userImageStorage.js";
import {
  applyRolesListScopeToWhere,
  applyUsersListScopeToWhere,
  assertRoleRecordAccess,
  assertUserRecordAccess
} from "../utils/listAccessScope.js";
import { ROLE_NAMES } from "../../../common/constants/roles.js";
import { crudRepository } from "../repositories/crudRepository.js";
import {
  DEFAULT_FLOW_CONFIG_JSON,
  DEFAULT_SCREEN_CONFIG_JSON
} from "../../../database/bootstrap/defaultConfigData.js";
import {
  formatBusinessInstituteStoredValue,
  normalizeBooleanSettingValue
} from "../../../common/utils/businessSettingValue.js";
import { invalidateRuntimeConfigCaches } from "../../../integrations/runtime/invalidateRuntimeConfigCaches.js";
import {
  BusinessInstitute,
  BusinessSetting,
  ErrorDetail,
  FBPermission,
  FlowConfig,
  Institute,
  InstituteErrorMap,
  InstituteSidebarSetting,
  Role,
  RoleFPermission,
  ScreenConfig,
  Sidebar,
  Terminal,
  User,
  UsersInstituteMap,
  FPermission,
  BPermission
} from "../../../models/index.js";

const MAX_LIMIT = 100;
const PAGINATION_QUERY_KEYS = ["page", "limit", "pageSize", "pagesize", "per_page"];

const hasPaginationQuery = (query) =>
  PAGINATION_QUERY_KEYS.some((key) => {
    const value = query[key];
    return value !== undefined && value !== null && String(value).trim() !== "";
  });

const normalizePage = (query) => {
  if (!hasPaginationQuery(query)) {
    return null;
  }

  const page = Number(query.page ?? 1);
  const limit = Number(
    query.limit ?? query.pageSize ?? query.pagesize ?? query.per_page ?? 10
  );
  if (!Number.isInteger(page) || page < 1) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid page value"
    });
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `Invalid limit value. Allowed range: 1-${MAX_LIMIT}`
    });
  }
  return { page, limit, offset: (page - 1) * limit };
};

const normalizeSearchText = (query) =>
  (query.search ?? query.q ?? query.keyword)?.trim() ?? "";

const parseDeleteIds = (rawId) => {
  // Single: "5" | Multi: "1,2,3,4" (spaces allowed around commas)
  const parts = String(rawId ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (!parts.length) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "id is required"
    });
  }

  const ids = [...new Set(parts.map((item) => Number(item)))];
  const invalid = ids.some((item) => !Number.isInteger(item) || item < 1);

  if (invalid) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: "Invalid id. Use a single id or comma-separated ids like 1,2,3,4"
    });
  }

  return ids;
};

const searchStringToBoolean = (raw) => {
  const s = String(raw).trim().toLowerCase();
  if (["1", "true", "yes", "active"].includes(s)) {
    return true;
  }
  if (["0", "false", "no", "inactive"].includes(s)) {
    return false;
  }
  return undefined;
};

const getRole = async (roleId) => Role.findByPk(roleId);

const getUserInstituteIds = async (userId) => {
  const mappings = await UsersInstituteMap.findAll({
    where: { users_id: userId },
    attributes: ["institute_id"]
  });
  return mappings.map((row) => Number(row.institute_id)).filter((id) => !Number.isNaN(id));
};
const asArray = (value) => (Array.isArray(value) ? value : []);
const now = () => new Date();
const asUniqueArray = (value) => [...new Set(asArray(value).map((item) => Number(item)).filter(Boolean))];

const LEGACY_CRUD_TABLES = new Set([
  "users",
  "institute",
  "screenconfig",
  "flowconfig",
  "role",
  "sidebar",
  "fpermissions",
  "bpermissions",
  "businesssettings",
  "errordetail",
  "transaction",
  "terminal"
]);

const LEGACY_LIST_MESSAGES = {
  users: "Users retrieved successfully",
  institute: "Institute retrieved successfully",
  screenconfig: "ScreenConfig retrieved successfully",
  flowconfig: "FlowConfig retrieved successfully",
  role: "Roles retrieved successfully",
  sidebar: "Sidebar retrieved successfully",
  fpermissions: "FPermissions retrieved successfully",
  bpermissions: "BPermissions retrieved successfully",
  businesssettings: "BusinessSettings retrieved successfully",
  errordetail: "ErrorDetail retrieved successfully",
  transaction: "Transaction retrieved successfully",
  terminal: "Terminals retrieved successfully"
};

const LEGACY_GET_MESSAGES = {
  users: "User retrieved successfully",
  institute: "Data retrieved successfully",
  screenconfig: "Data retrieved successfully",
  flowconfig: "Data retrieved successfully",
  role: "Role retrieved successfully",
  sidebar: "Data retrieved successfully",
  fpermissions: "Data retrieved successfully",
  bpermissions: "Data retrieved successfully",
  businesssettings: "Data retrieved successfully",
  errordetail: "Data retrieved successfully",
  transaction: "Data retrieved successfully",
  terminal: "Terminals retrieved successfully"
};

const boolTo01 = (v) => (v === true || v === 1 || v === "1" ? 1 : 0);

const formatScreenFlowValue = (v) => {
  if (v === null || v === undefined || v === "") {
    return null;
  }
  if (typeof v === "object") {
    try {
      return JSON.stringify(v);
    } catch {
      return null;
    }
  }
  return v;
};

const formatTransactionFine = (v) => {
  if (v === null || v === undefined) {
    return v;
  }
  const n = Number(v);
  return Number.isFinite(n) ? n : v;
};

const getAllTerminalInstitutePairs = async (transaction) =>
  Terminal.findAll({
    attributes: ["id", "institute_id"],
    where: { status: true },
    transaction
  });

const normalizeBinaryFlag = (value, fieldName) => {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number" || typeof value === "string") {
    const parsed = Number(value);
    if (parsed === 1) {
      return true;
    }
    if (parsed === 0) {
      return false;
    }
  }
  throw new AppError({
    statusCode: 400,
    code: ERROR_CODES.VALIDATION_ERROR,
    message: `${fieldName} must be one of: 0, 1, true, false`
  });
};

const normalizeBusinessSettingValueForStorage = (payload) => {
  const normalized = { ...payload };
  if (!Object.prototype.hasOwnProperty.call(normalized, "value") || normalized.value === null || normalized.value === undefined) {
    return normalized;
  }

  const dataType = normalized.data_type;
  if (dataType === "json" && typeof normalized.value === "object") {
    normalized.value = JSON.stringify(normalized.value);
    return normalized;
  }

  if (dataType === "boolean") {
    normalized.value = normalizeBooleanSettingValue(normalized.value);
    return normalized;
  }

  normalized.value = String(normalized.value);
  return normalized;
};

const normalizeConfigValueForStorage = (tableName, payload) => {
  const normalized = { ...payload };
  if (tableName === "businesssettings") {
    return normalizeBusinessSettingValueForStorage(normalized);
  }
  if (["screenconfig", "flowconfig"].includes(tableName) && Object.prototype.hasOwnProperty.call(normalized, "value")) {
    if (typeof normalized.value !== "string") {
      // keep DB writes safe for both TEXT/JSON column definitions
      normalized.value = JSON.stringify(normalized.value);
    }
  }
  return normalized;
};

const normalizeBusinessInstitutePayload = async (payload, transaction) => {
  const normalized = { ...payload };
  if (!Object.prototype.hasOwnProperty.call(normalized, "value")) {
    return normalized;
  }

  const businessId = normalized.business_id ?? normalized.businesssettings_id;
  if (!businessId) {
    return normalized;
  }

  const setting = await BusinessSetting.findByPk(businessId, {
    attributes: ["data_type"],
    transaction
  });

  if (!setting?.data_type) {
    return normalized;
  }

  normalized.value = formatBusinessInstituteStoredValue(normalized.value, setting.data_type);
  return normalized;
};

export class CrudService {
  normalizeTableName(tableName) {
    return normalizeCrudTableName(tableName);
  }

  getConfigOrThrow(tableName) {
    const normalized = this.normalizeTableName(tableName);
    const config = getTableConfig(normalized);
    if (!config) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: `CRUD is not enabled for table '${tableName}'`
      });
    }
    return { config, normalizedTableName: normalized };
  }

  async assertInstituteAccess({ auth, instituteId }) {
    const role = await getRole(auth.role_id);
    if (!role) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "Role not found"
      });
    }
    if (role.issuperadmin || role.name === ROLE_NAMES.SUPERADMIN) {
      return;
    }

    const mapping = await UsersInstituteMap.findOne({
      where: {
        users_id: auth.userid,
        institute_id: instituteId
      }
    });
    if (!mapping) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "Unauthorized institute access"
      });
    }
  }

  async create({ tableName, payload, auth }) {
    const { config, normalizedTableName } = this.getConfigOrThrow(tableName);
    if (config.instituteScoped && payload.institute_id === undefined) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "institute_id is required"
      });
    }
    if (config.instituteScoped && payload.institute_id !== undefined) {
      await this.assertInstituteAccess({ auth, instituteId: payload.institute_id });
    }

    return sequelize.transaction(async (transaction) => {
      let normalizedPayload = normalizeConfigValueForStorage(
        normalizedTableName,
        this.normalizeStatusFields(payload)
      );
      if (normalizedTableName === "sidebar") {
        normalizedPayload = this.normalizeSidebarPayload(normalizedPayload);
      }
      if (normalizedTableName === "businessinstitute") {
        normalizedPayload = await normalizeBusinessInstitutePayload(normalizedPayload, transaction);
      }
      await validateInsertPayload({ tableName: normalizedTableName, payload: normalizedPayload, transaction });

      const createPayload = {
        ...normalizedPayload,
        createdat: now(),
        lastmodifiedat: now(),
        createdby: auth.userid,
        lastmodifiedby: auth.userid
      };

      if (normalizedTableName === "users") {
        createPayload.password = await bcrypt.hash(String(payload.password), 10);
      }
      if (normalizedTableName === "role") {
        delete createPayload.permissions;
      }
      if (normalizedTableName === "fpermissions") {
        delete createPayload.bpermissions_id;
      }

      const created = await crudRepository.create(config.model, createPayload, { transaction });
      await this.handleCreateDeltaRules({
        tableName,
        normalizedTableName,
        payload: normalizedPayload,
        created: created.toJSON(),
        auth,
        transaction
      });
      const createdJson = created.toJSON();
      if (
        normalizedTableName === "businesssettings" ||
        normalizedTableName === "businessinstitute" ||
        normalizedTableName === "terminal"
      ) {
        invalidateRuntimeConfigCaches();
      }
      return createdJson;
    });
  }

  resolveSidebarNavigation(payload) {
    const navigationtype = payload.navigationtype || "group";
    if (!["group", "route", "flow"].includes(navigationtype)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "navigationtype must be one of group, route, flow"
      });
    }

    const route = navigationtype === "route" ? payload.route || null : null;
    const flow = navigationtype === "flow" ? payload.flow || null : null;
    return { navigationtype, route, flow };
  }

  normalizeSidebarPayload(payload, existing = null) {
    const normalized = { ...payload };
    const resolvedNavigation = normalized.navigationtype ?? existing?.navigationtype;

    if (!resolvedNavigation) {
      return normalized;
    }
    if (!["group", "route", "flow"].includes(resolvedNavigation)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "navigationtype must be one of group, route, flow"
      });
    }

    if (resolvedNavigation === "group") {
      normalized.navigationtype = "group";
      normalized.route = null;
      normalized.flow = null;
      return normalized;
    }

    if (resolvedNavigation === "route") {
      const routeValue = normalized.route ?? existing?.route;
      if (!routeValue) {
        throw new AppError({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
          message: "route is required when navigationtype is route"
        });
      }
      normalized.navigationtype = "route";
      normalized.route = routeValue;
      normalized.flow = null;
      return normalized;
    }

    const flowValue = normalized.flow ?? existing?.flow;
    if (!flowValue) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "flow is required when navigationtype is flow"
      });
    }
    normalized.navigationtype = "flow";
    normalized.flow = flowValue;
    normalized.route = null;
    return normalized;
  }

  async handleCreateDeltaRules({ tableName, normalizedTableName, payload, created, auth, transaction }) {
    void tableName;
    if (normalizedTableName === "businesssettings") {
      const terminalPairs = await getAllTerminalInstitutePairs(transaction);
      const rows = terminalPairs.map((pair) => ({
        business_id: created.id,
        institute_id: pair.institute_id,
        terminal_id: pair.id,
        value: formatBusinessInstituteStoredValue(created.value ?? payload.value, payload.data_type),
        createdat: now(),
        lastmodifiedat: now(),
        createdby: auth.userid,
        lastmodifiedby: auth.userid
      }));
      if (rows.length) {
        await BusinessInstitute.bulkCreate(rows, { transaction });
      }
      return;
    }

    if (normalizedTableName === "errordetail") {
      const terminalPairs = await getAllTerminalInstitutePairs(transaction);
      const rows = terminalPairs.map((pair) => ({
        institute_id: pair.institute_id,
        terminal_id: pair.id,
        error_id: created.id,
        value: payload.value || created.name,
        createdat: now(),
        lastmodifiedat: now(),
        createdby: auth.userid,
        lastmodifiedby: auth.userid
      }));
      if (rows.length) {
        await InstituteErrorMap.bulkCreate(rows, { transaction });
      }
      return;
    }

    if (normalizedTableName === "fpermissions") {
      const bpermissions = asArray(payload.bpermissions_id);
      if (bpermissions.length) {
        await FBPermission.bulkCreate(
          bpermissions.map((id) => ({
            fpermission_id: created.id,
            bpermission_id: id,
            createdat: now(),
            lastmodifiedat: now(),
            createdby: auth.userid,
            lastmodifiedby: auth.userid
          })),
          { transaction }
        );
      }
      return;
    }

    if (normalizedTableName === "institute") {
      const adminUsers = await User.findAll({
        attributes: ["id"],
        where: { role_id: 1, status: true },
        transaction
      });
      if (adminUsers.length) {
        await UsersInstituteMap.bulkCreate(
          adminUsers.map((user) => ({
            users_id: user.id,
            institute_id: created.id,
            createdat: now(),
            lastmodifiedat: now(),
            createdby: auth.userid,
            lastmodifiedby: auth.userid
          })),
          { transaction }
        );
      }
      return;
    }

    if (normalizedTableName === "sidebar") {
      const nav = this.resolveSidebarNavigation(payload);
      const terminalPairs = await getAllTerminalInstitutePairs(transaction);
      if (terminalPairs.length) {
        await InstituteSidebarSetting.bulkCreate(
          terminalPairs.map((pair) => ({
            institute_id: pair.institute_id,
            sidebar_id: created.id,
            terminal_id: pair.id,
            name: created.name,
            value: payload.value || created.name,
            navigationtype: nav.navigationtype,
            flow: nav.flow,
            route: nav.route,
            createdat: now(),
            lastmodifiedat: now(),
            createdby: auth.userid,
            lastmodifiedby: auth.userid
          })),
          { transaction }
        );
      }
      return;
    }

    if (normalizedTableName === "role") {
      const permissions = asArray(payload.permissions);
      if (permissions.length) {
        await RoleFPermission.bulkCreate(
          permissions.map((permissionId) => ({
            role_id: created.id,
            fpermissions_id: permissionId,
            createdat: now(),
            lastmodifiedat: now(),
            createdby: auth.userid,
            lastmodifiedby: auth.userid
          })),
          { transaction }
        );
      }
      return;
    }

    if (normalizedTableName === "terminal") {
      const instituteId = created.institute_id;
      const businessSettings = await BusinessSetting.findAll({ where: { status: true }, transaction });
      const instituteSidebarDefaults = await InstituteSidebarSetting.findAll({
        where: { institute_id: instituteId, terminal_id: null },
        transaction
      });
      const sidebars =
        instituteSidebarDefaults.length > 0
          ? instituteSidebarDefaults
          : await Sidebar.findAll({
              where: { status: true },
              attributes: ["id", "name", "value", "navigationtype", "flow", "route"],
              order: [["id", "ASC"]],
              transaction
            });
      const errorDetails = await ErrorDetail.findAll({ where: { status: true }, transaction });

      if (businessSettings.length) {
        await BusinessInstitute.bulkCreate(
          businessSettings.map((setting) => ({
            business_id: setting.id,
            institute_id: instituteId,
            terminal_id: created.id,
            value: formatBusinessInstituteStoredValue(setting.value || "", setting.data_type),
            createdat: now(),
            lastmodifiedat: now(),
            createdby: auth.userid,
            lastmodifiedby: auth.userid
          })),
          { transaction }
        );
      }

      if (sidebars.length) {
        const sidebarRows =
          instituteSidebarDefaults.length > 0
            ? sidebars.map((sidebar) => ({
                institute_id: instituteId,
                sidebar_id: sidebar.sidebar_id,
                terminal_id: created.id,
                name: sidebar.name,
                value: sidebar.value,
                navigationtype: sidebar.navigationtype,
                flow: sidebar.flow,
                route: sidebar.route,
                createdat: now(),
                lastmodifiedat: now(),
                createdby: auth.userid,
                lastmodifiedby: auth.userid
              }))
            : sidebars.map((sidebar) => {
                const navigationtype = sidebar.navigationtype || "group";
                return {
                  institute_id: instituteId,
                  sidebar_id: sidebar.id,
                  terminal_id: created.id,
                  name: sidebar.name,
                  value: sidebar.value ?? sidebar.name ?? null,
                  navigationtype,
                  flow: navigationtype === "flow" ? sidebar.flow ?? null : null,
                  route: navigationtype === "route" ? sidebar.route ?? null : null,
                  createdat: now(),
                  lastmodifiedat: now(),
                  createdby: auth.userid,
                  lastmodifiedby: auth.userid
                };
              });

        await InstituteSidebarSetting.bulkCreate(
          sidebarRows,
          { transaction }
        );
      }

      if (errorDetails.length) {
        await InstituteErrorMap.bulkCreate(
          errorDetails.map((error) => ({
            institute_id: instituteId,
            terminal_id: created.id,
            error_id: error.id,
            value: error.name,
            createdat: now(),
            lastmodifiedat: now(),
            createdby: auth.userid,
            lastmodifiedby: auth.userid
          })),
          { transaction }
        );
      }

      await ScreenConfig.create(
        {
          institute_id: instituteId,
          terminal_id: created.id,
          value: DEFAULT_SCREEN_CONFIG_JSON,
          createdat: now(),
          lastmodifiedat: now(),
          createdby: auth.userid,
          lastmodifiedby: auth.userid
        },
        { transaction }
      );

      await FlowConfig.create(
        {
          institute_id: instituteId,
          terminal_id: created.id,
          value: DEFAULT_FLOW_CONFIG_JSON,
          createdat: now(),
          lastmodifiedat: now(),
          createdby: auth.userid,
          lastmodifiedby: auth.userid
        },
        { transaction }
      );
      return;
    }

    if (normalizedTableName === "users") {
      const instituteIds = asArray(payload.institute_id);
      if (instituteIds.length) {
        await UsersInstituteMap.bulkCreate(
          instituteIds.map((instituteId) => ({
            users_id: created.id,
            institute_id: instituteId,
            createdat: now(),
            lastmodifiedat: now(),
            createdby: auth.userid,
            lastmodifiedby: auth.userid
          })),
          { transaction }
        );
      }
    }
  }

  normalizeStatusFields(payload) {
    const normalized = { ...payload };
    if (Object.prototype.hasOwnProperty.call(normalized, "status")) {
      normalized.status = normalizeBinaryFlag(normalized.status, "status");
    }
    if (Object.prototype.hasOwnProperty.call(normalized, "issuperadmin")) {
      normalized.issuperadmin = normalizeBinaryFlag(normalized.issuperadmin, "issuperadmin");
    }
    return normalized;
  }

  splitChangeTrackerPayload(payload) {
    const hasTracker =
      Object.prototype.hasOwnProperty.call(payload, "updates") ||
      Object.prototype.hasOwnProperty.call(payload, "inserts") ||
      Object.prototype.hasOwnProperty.call(payload, "deletes");
    if (!hasTracker) {
      return { updates: payload, inserts: {}, deletes: {} };
    }
    return {
      updates: payload.updates || {},
      inserts: payload.inserts || {},
      deletes: payload.deletes || {}
    };
  }

  async ensureIdsExist(model, ids, message) {
    const uniqueIds = asUniqueArray(ids);
    if (!uniqueIds.length) {
      return;
    }
    const found = await model.findAll({ where: { id: { [Op.in]: uniqueIds } }, attributes: ["id"] });
    if (found.length !== uniqueIds.length) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message
      });
    }
  }

  remapUpdateFields(tableName, updates) {
    const mapped = { ...updates };
    if (tableName === "businessinstitute" && Object.prototype.hasOwnProperty.call(mapped, "businesssettings_id")) {
      mapped.business_id = mapped.businesssettings_id;
      delete mapped.businesssettings_id;
    }
    return mapped;
  }

  async syncTerminalRelatedInstituteId({ terminalId, newInstituteId, userId, transaction }) {
    const institutePatch = {
      institute_id: newInstituteId,
      lastmodifiedat: new Date(),
      lastmodifiedby: userId
    };

    await BusinessInstitute.update(institutePatch, {
      where: { terminal_id: terminalId },
      transaction
    });
    await InstituteErrorMap.update(institutePatch, {
      where: { terminal_id: terminalId },
      transaction
    });
    await InstituteSidebarSetting.update(institutePatch, {
      where: { terminal_id: terminalId },
      transaction
    });
    await ScreenConfig.update(institutePatch, {
      where: { terminal_id: terminalId },
      transaction
    });
    await FlowConfig.update(institutePatch, {
      where: { terminal_id: terminalId },
      transaction
    });
  }

  async applyUpdateDeltaRules({ tableName, id, inserts, deletes, auth, transaction }) {
    if (tableName === "users") {
      const addInstituteIds = asUniqueArray(inserts.institute_id);
      const removeInstituteIds = asUniqueArray(deletes.institute_id);
      await this.ensureIdsExist(Institute, addInstituteIds, "Invalid institute_id");
      await this.ensureIdsExist(Institute, removeInstituteIds, "Invalid institute_id");

      if (addInstituteIds.length) {
        await UsersInstituteMap.bulkCreate(
          addInstituteIds.map((instituteId) => ({
            users_id: id,
            institute_id: instituteId,
            createdat: now(),
            lastmodifiedat: now(),
            createdby: auth.userid,
            lastmodifiedby: auth.userid
          })),
          { transaction, ignoreDuplicates: true }
        );
      }
      if (removeInstituteIds.length) {
        await UsersInstituteMap.destroy({
          where: { users_id: id, institute_id: { [Op.in]: removeInstituteIds } },
          transaction
        });
      }
      return;
    }

    if (tableName === "role") {
      const addPermissions = asUniqueArray(inserts.permissions);
      const removePermissions = asUniqueArray(deletes.permissions);
      await this.ensureIdsExist(FPermission, addPermissions, "Invalid permissions");
      await this.ensureIdsExist(FPermission, removePermissions, "Invalid permissions");

      if (addPermissions.length) {
        await RoleFPermission.bulkCreate(
          addPermissions.map((permissionId) => ({
            role_id: id,
            fpermissions_id: permissionId,
            createdat: now(),
            lastmodifiedat: now(),
            createdby: auth.userid,
            lastmodifiedby: auth.userid
          })),
          { transaction, ignoreDuplicates: true }
        );
      }
      if (removePermissions.length) {
        await RoleFPermission.destroy({
          where: { role_id: id, fpermissions_id: { [Op.in]: removePermissions } },
          transaction
        });
      }
      return;
    }

    if (tableName === "fpermissions") {
      const addBPermissions = asUniqueArray(inserts.bpermissions_id);
      const removeBPermissions = asUniqueArray(deletes.bpermissions_id);
      await this.ensureIdsExist(BPermission, addBPermissions, "Invalid bpermissions_id");
      await this.ensureIdsExist(BPermission, removeBPermissions, "Invalid bpermissions_id");

      if (addBPermissions.length) {
        await FBPermission.bulkCreate(
          addBPermissions.map((permissionId) => ({
            fpermission_id: id,
            bpermission_id: permissionId,
            createdat: now(),
            lastmodifiedat: now(),
            createdby: auth.userid,
            lastmodifiedby: auth.userid
          })),
          { transaction, ignoreDuplicates: true }
        );
      }
      if (removeBPermissions.length) {
        await FBPermission.destroy({
          where: { fpermission_id: id, bpermission_id: { [Op.in]: removeBPermissions } },
          transaction
        });
      }
    }
  }

  async update({ tableName, id, payload, auth }) {
    const { config, normalizedTableName } = this.getConfigOrThrow(tableName);
    const existing = await crudRepository.findById(config.model, id);
    if (!existing) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Record not found"
      });
    }

    const { updates, inserts, deletes } = this.splitChangeTrackerPayload(payload);
    const remappedUpdates = this.remapUpdateFields(normalizedTableName, updates);

    const instituteId = remappedUpdates.institute_id ?? existing.institute_id;
    if (config.instituteScoped && instituteId !== undefined) {
      await this.assertInstituteAccess({ auth, instituteId });
    }

    return sequelize.transaction(async (transaction) => {
      let normalizedPayload = normalizeConfigValueForStorage(
        normalizedTableName,
        this.normalizeStatusFields(remappedUpdates)
      );
      if (normalizedTableName === "sidebar") {
        normalizedPayload = this.normalizeSidebarPayload(normalizedPayload, existing.toJSON());
      }
      if (normalizedTableName === "businessinstitute") {
        normalizedPayload = await normalizeBusinessInstitutePayload(normalizedPayload, transaction);
      }
      await validateUpdatePayload({
        tableName: normalizedTableName,
        id,
        payload: normalizedPayload,
        transaction
      });

      if (normalizedTableName === "users" && Object.prototype.hasOwnProperty.call(normalizedPayload, "password")) {
        normalizedPayload.password = await bcrypt.hash(String(normalizedPayload.password), 10);
      }

      if (
        normalizedTableName === "users" &&
        Object.prototype.hasOwnProperty.call(normalizedPayload, "image") &&
        existing.image &&
        normalizedPayload.image &&
        normalizedPayload.image !== existing.image
      ) {
        await deleteStoredUserImage(existing.image);
      }

      const updatePayload = {
        ...normalizedPayload,
        lastmodifiedat: new Date(),
        lastmodifiedby: auth.userid
      };
      const updated = await crudRepository.update(config.model, id, updatePayload, { transaction });

      if (
        normalizedTableName === "terminal" &&
        Object.prototype.hasOwnProperty.call(normalizedPayload, "institute_id")
      ) {
        const newInstituteId = Number(normalizedPayload.institute_id);
        const previousInstituteId = Number(existing.institute_id);
        if (
          !Number.isNaN(newInstituteId) &&
          newInstituteId > 0 &&
          newInstituteId !== previousInstituteId
        ) {
          await this.ensureIdsExist(Institute, [newInstituteId], "Invalid institute_id");
          await this.syncTerminalRelatedInstituteId({
            terminalId: id,
            newInstituteId,
            userId: auth.userid,
            transaction
          });
        }
      }

      await this.applyUpdateDeltaRules({
        tableName: normalizedTableName,
        id,
        inserts,
        deletes,
        auth,
        transaction
      });
      const updatedJson = updated.toJSON();
      if (
        normalizedTableName === "businesssettings" ||
        normalizedTableName === "businessinstitute" ||
        normalizedTableName === "terminal"
      ) {
        invalidateRuntimeConfigCaches();
      }
      return updatedJson;
    });
  }

  async delete({ tableName, id, auth }) {
    const { config, normalizedTableName } = this.getConfigOrThrow(tableName);
    // Supports single id (`/5`) or comma-separated multi delete (`/1,2,3,4`)
    const ids = parseDeleteIds(id);
    const existingRows = await crudRepository.findAllByIds(config.model, ids, {
      attributes: config.instituteScoped ? ["id", "institute_id"] : ["id"]
    });

    if (existingRows.length !== ids.length) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "One or more ids are invalid"
      });
    }

    if (config.instituteScoped) {
      const instituteIds = [...new Set(existingRows.map((row) => row.institute_id).filter(Boolean))];
      for (const instituteId of instituteIds) {
        await this.assertInstituteAccess({ auth, instituteId });
      }
    }

    return sequelize.transaction(async (transaction) => {
      const affected = ids.length === 1
        ? await crudRepository.delete(config.model, ids[0], { transaction })
        : await crudRepository.deleteMany(config.model, ids, { transaction });

      if (affected !== ids.length) {
        throw new AppError({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
          message: "Delete operation failed for one or more ids"
        });
      }
      if (
        normalizedTableName === "businesssettings" ||
        normalizedTableName === "businessinstitute"
      ) {
        invalidateRuntimeConfigCaches();
      }
      return { ids, count: ids.length };
    });
  }

  async view({ tableName, query, auth, skipInstituteAccess = false }) {
    const { config, normalizedTableName } = this.getConfigOrThrow(tableName);
    const pagination = normalizePage(query);
    const sortBy = query.sort_by || "id";
    const sortOrder = (query.sort_order || "asc").toLowerCase();

    if (!config.sortableColumns.includes(sortBy)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: `Invalid sort_by '${sortBy}'`
      });
    }
    if (!["asc", "desc"].includes(sortOrder)) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Invalid sort_order. Allowed: asc, desc"
      });
    }

    const where = {};
    if (config.instituteScoped) {
      const rawInst = query.institute_id;
      const hasInst =
        rawInst !== undefined && rawInst !== null && String(rawInst).trim() !== "";
      const instituteId = hasInst ? Number(rawInst) : null;

      if (hasInst && (Number.isNaN(instituteId) || instituteId < 1)) {
        throw new AppError({
          statusCode: 400,
          code: ERROR_CODES.VALIDATION_ERROR,
          message: "Invalid institute_id"
        });
      }

      if (hasInst) {
        if (!skipInstituteAccess) {
          await this.assertInstituteAccess({ auth, instituteId });
        }
        where.institute_id = instituteId;
      } else if (config.optionalInstituteFilter) {
        if (skipInstituteAccess) {
          throw new AppError({
            statusCode: 400,
            code: ERROR_CODES.VALIDATION_ERROR,
            message: "institute_id is mandatory for this table"
          });
        }
        const role = await getRole(auth.role_id);
        const isSuper = role?.issuperadmin || role?.name === ROLE_NAMES.SUPERADMIN;
        if (!isSuper) {
          const allowedInstituteIds = await getUserInstituteIds(auth.userid);
          if (!allowedInstituteIds.length) {
            throw new AppError({
              statusCode: 403,
              code: ERROR_CODES.FORBIDDEN,
              message: "No institute access configured for this user"
            });
          }
          where.institute_id = { [Op.in]: allowedInstituteIds };
        }
      } else {
        const role = await getRole(auth.role_id);
        const isSuper = role?.issuperadmin || role?.name === ROLE_NAMES.SUPERADMIN;
        if (!isSuper) {
          throw new AppError({
            statusCode: 400,
            code: ERROR_CODES.VALIDATION_ERROR,
            message: "institute_id is mandatory for this table"
          });
        }
      }
    }

    if (normalizedTableName === "users") {
      await applyUsersListScopeToWhere({ auth, where });
    } else if (normalizedTableName === "role") {
      await applyRolesListScopeToWhere({ auth, where });
    }

    const search = normalizeSearchText(query);
    const orConditions = [];
    if (search && config.searchableColumns?.length) {
      for (const column of config.searchableColumns) {
        if (column === "status") {
          const asBool = searchStringToBoolean(search);
          if (asBool !== undefined) {
            orConditions.push({ [column]: asBool });
          }
          continue;
        }
        orConditions.push({ [column]: { [Op.like]: `%${search}%` } });
      }
    }
    if (search && config.searchAssociationPaths?.length) {
      for (const path of config.searchAssociationPaths) {
        orConditions.push({ [`$${path}$`]: { [Op.like]: `%${search}%` } });
      }
    }
    if (orConditions.length) {
      where[Op.or] = orConditions;
    }

    const includes = config.listIncludes ?? [];
    const needsDistinct =
      includes.length > 0 || Boolean(search && config.searchAssociationPaths?.length);

    const findOptions = {
      where,
      attributes: config.visibleColumns,
      include: includes,
      order: [[sortBy, sortOrder]],
      ...(needsDistinct ? { distinct: true, subQuery: false } : {})
    };

    if (pagination) {
      findOptions.limit = pagination.limit;
      findOptions.offset = pagination.offset;
    }

    const result = await crudRepository.findAndCount(config.model, findOptions);

    const plainRows = result.rows.map((row) => row.toJSON());

    if (LEGACY_CRUD_TABLES.has(normalizedTableName)) {
      const data = await this.shapeLegacyListRows(normalizedTableName, plainRows);
      return {
        status: true,
        message: LEGACY_LIST_MESSAGES[normalizedTableName],
        count: result.count,
        data
      };
    }

    return {
      status: true,
      totalRecords: result.count,
      totalPages: pagination ? Math.ceil(result.count / pagination.limit) || 0 : 1,
      page: pagination?.page ?? 1,
      limit: pagination?.limit ?? result.count,
      data: plainRows
    };
  }

  async viewById({ tableName, id, auth }) {
    const numericId = Number(id);
    if (!Number.isInteger(numericId) || numericId < 1) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Invalid id"
      });
    }

    const { config, normalizedTableName } = this.getConfigOrThrow(tableName);
    if (!LEGACY_CRUD_TABLES.has(normalizedTableName)) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Record not found"
      });
    }

    const existing = await crudRepository.findById(config.model, numericId, {
      attributes: config.visibleColumns
    });

    if (!existing) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Record not found"
      });
    }

    const row = existing.toJSON();

    if (config.instituteScoped && row.institute_id !== undefined && row.institute_id !== null) {
      await this.assertInstituteAccess({ auth, instituteId: row.institute_id });
    }

    if (normalizedTableName === "users") {
      await assertUserRecordAccess({ auth, userRecord: row });
    } else if (normalizedTableName === "role") {
      await assertRoleRecordAccess({ auth, roleRecord: row });
    }

    const [shaped] = await this.shapeLegacyListRows(normalizedTableName, [row]);
    return {
      status: true,
      message: LEGACY_GET_MESSAGES[normalizedTableName],
      data: shaped
    };
  }

  async shapeLegacyListRows(normalizedTableName, plainRows) {
    if (!plainRows.length) {
      return [];
    }

    if (normalizedTableName === "users") {
      const ids = plainRows.map((r) => r.id);
      const maps = await UsersInstituteMap.findAll({
        where: { users_id: { [Op.in]: ids } },
        attributes: ["users_id", "institute_id"],
        order: [["institute_id", "ASC"]]
      });
      const byUser = {};
      maps.forEach((m) => {
        const uid = Number(m.users_id);
        if (!byUser[uid]) {
          byUser[uid] = [];
        }
        byUser[uid].push(Number(m.institute_id));
      });
      return plainRows.map((r) => ({
        id: r.id,
        username: r.username,
        email: r.email || "",
        mobileno: r.mobileno || "",
        image: r.image || "",
        password: "*******",
        status: boolTo01(r.status),
        role_id: r.role_id,
        institute_id: byUser[r.id] ?? []
      }));
    }

    if (normalizedTableName === "institute") {
      return plainRows.map((r) => ({
        id: r.id,
        name: r.name,
        status: boolTo01(r.status)
      }));
    }

    if (normalizedTableName === "screenconfig" || normalizedTableName === "flowconfig") {
      return plainRows.map((r) => ({
        id: r.id,
        institute_id: r.institute_id,
        terminal_id: r.terminal_id,
        value: formatScreenFlowValue(r.value)
      }));
    }

    if (normalizedTableName === "role") {
      const ids = plainRows.map((r) => r.id);
      const rfps = await RoleFPermission.findAll({
        where: { role_id: { [Op.in]: ids } },
        attributes: ["role_id", "fpermissions_id"],
        order: [["fpermissions_id", "ASC"]]
      });
      const byRole = {};
      rfps.forEach((x) => {
        const rid = Number(x.role_id);
        if (!byRole[rid]) {
          byRole[rid] = [];
        }
        byRole[rid].push(Number(x.fpermissions_id));
      });
      return plainRows.map((r) => ({
        id: r.id,
        name: r.name,
        status: boolTo01(r.status),
        permissions: byRole[r.id] ?? []
      }));
    }

    if (normalizedTableName === "sidebar") {
      return plainRows.map((r) => ({
        id: r.id,
        name: r.name,
        icon: r.icon,
        navigationtype: r.navigationtype ?? null,
        route: r.route ?? null,
        flow: r.flow ?? null,
        value: r.value ?? null,
        parent_id: r.parent_id,
        fpermissions_id: r.fpermissions_id
      }));
    }

    if (normalizedTableName === "fpermissions") {
      const ids = plainRows.map((r) => r.id);
      const fbs = await FBPermission.findAll({
        where: { fpermission_id: { [Op.in]: ids } },
        attributes: ["fpermission_id", "bpermission_id"],
        order: [["bpermission_id", "ASC"]]
      });
      const byFp = {};
      fbs.forEach((x) => {
        const fpid = Number(x.fpermission_id);
        if (!byFp[fpid]) {
          byFp[fpid] = [];
        }
        byFp[fpid].push(Number(x.bpermission_id));
      });
      return plainRows.map((r) => ({
        id: r.id,
        name: r.name,
        parent_id: r.parent_id,
        bpermissions_id: byFp[r.id] ?? []
      }));
    }

    if (normalizedTableName === "bpermissions") {
      return plainRows.map((r) => ({
        id: r.id,
        name: r.name
      }));
    }

    if (normalizedTableName === "businesssettings") {
      return plainRows.map((r) => ({
        id: r.id,
        name: r.name,
        value: r.value,
        options: r.options ?? null,
        data_type: r.data_type,
        parent_id: r.parent_id
      }));
    }

    if (normalizedTableName === "errordetail") {
      return plainRows.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name
      }));
    }

    if (normalizedTableName === "transaction") {
      return plainRows.map((r) => ({
        id: r.id,
        institute_id: r.institute_id,
        terminal_id: r.terminal_id,
        type: r.type,
        cardid: r.cardid,
        bookid: r.bookid,
        title: r.title,
        duedate: r.duedate,
        fine: formatTransactionFine(r.fine),
        status: String(r.status ?? ""),
        remarks: r.remarks
      }));
    }

    if (normalizedTableName === "terminal") {
      return plainRows.map((r) => ({
        id: r.id,
        institute_id: r.institute_id,
        name: r.name
      }));
    }

    return plainRows;
  }
}

export const crudService = new CrudService();
