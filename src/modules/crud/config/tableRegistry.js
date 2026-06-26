import models from "../../../models/index.js";
import { tableCrudPermissions } from "./crudPermissionMap.js";

const featureFor = (table) => tableCrudPermissions[table]?.feature ?? "Manage";

/** URL segment aliases → registry keys (same as CrudService.normalizeTableName) */
const TABLE_ROUTE_ALIASES = {
  user: "users",
  roles: "role",
  fpermission: "fpermissions",
  bpermission: "bpermissions",
  transactions: "transaction"
};

export const normalizeCrudTableName = (param) => TABLE_ROUTE_ALIASES[param] || param;

export const tableRegistry = {
  users: {
    model: models.User,
    featureName: featureFor("users"),
    visibleColumns: ["id", "username", "email", "mobileno", "image", "status", "role_id"],
    searchableColumns: ["username", "email", "mobileno", "status"],
    sortableColumns: ["id", "username", "createdat"],
    instituteScoped: false
  },
  institute: {
    model: models.Institute,
    featureName: featureFor("institute"),
    visibleColumns: ["id", "name", "status"],
    searchableColumns: ["name", "status"],
    sortableColumns: ["id", "name", "createdat"],
    instituteScoped: false
  },
  role: {
    model: models.Role,
    featureName: featureFor("role"),
    visibleColumns: ["id", "name", "status"],
    searchableColumns: ["name"],
    sortableColumns: ["id", "name", "createdat"],
    instituteScoped: false
  },
  sidebar: {
    model: models.Sidebar,
    featureName: featureFor("sidebar"),
    visibleColumns: [
      "id",
      "name",
      "icon",
      "navigationtype",
      "route",
      "flow",
      "value",
      "parent_id",
      "fpermissions_id"
    ],
    searchableColumns: ["name", "icon", "navigationtype", "route", "flow", "value"],
    sortableColumns: ["id", "name", "createdat"],
    instituteScoped: false
  },
  fpermissions: {
    model: models.FPermission,
    featureName: featureFor("fpermissions"),
    visibleColumns: ["id", "name", "parent_id"],
    searchableColumns: ["name"],
    sortableColumns: ["id", "name", "createdat"],
    instituteScoped: false
  },
  bpermissions: {
    model: models.BPermission,
    featureName: featureFor("bpermissions"),
    visibleColumns: ["id", "name", "status"],
    searchableColumns: ["name"],
    sortableColumns: ["id", "name", "createdat"],
    instituteScoped: false
  },
  businesssettings: {
    model: models.BusinessSetting,
    featureName: featureFor("businesssettings"),
    visibleColumns: ["id", "name", "value", "data_type", "options", "parent_id"],
    searchableColumns: ["name", "value", "data_type", "options"],
    sortableColumns: ["id", "name", "createdat"],
    instituteScoped: false
  },
  businessinstitute: {
    model: models.BusinessInstitute,
    featureName: featureFor("businessinstitute"),
    visibleColumns: ["id", "business_id", "institute_id", "terminal_id", "value"],
    searchableColumns: ["value"],
    listIncludes: [
      {
        model: models.BusinessSetting,
        attributes: ["id", "name", "data_type", "options", "parent_id", "value"],
        required: false
      },
      { model: models.Institute, attributes: ["id", "name"], required: false },
      { model: models.Terminal, attributes: ["id", "name"], required: false }
    ],
    sortableColumns: ["id", "createdat"],
    instituteScoped: true,
    requiredFilters: ["institute_id"]
  },
  institutesidebarsettings: {
    model: models.InstituteSidebarSetting,
    featureName: featureFor("institutesidebarsettings"),
    visibleColumns: [
      "id",
      "institute_id",
      "sidebar_id",
      "terminal_id",
      "name",
      "value",
      "navigationtype",
      "flow",
      "route"
    ],
    searchableColumns: ["name", "value", "navigationtype", "flow", "route"],
    listIncludes: [
      {
        model: models.Sidebar,
        attributes: ["id", "name", "icon", "parent_id", "fpermissions_id"],
        required: false
      },
      { model: models.Institute, attributes: ["id", "name"], required: false },
      { model: models.Terminal, attributes: ["id", "name"], required: false }
    ],
    sortableColumns: ["id", "name", "createdat"],
    instituteScoped: true,
    requiredFilters: ["institute_id"]
  },
  errordetail: {
    model: models.ErrorDetail,
    featureName: featureFor("errordetail"),
    visibleColumns: ["id", "code", "name"],
    searchableColumns: ["code", "name"],
    sortableColumns: ["id", "code", "createdat"],
    instituteScoped: false
  },
  instituteerrormap: {
    model: models.InstituteErrorMap,
    featureName: featureFor("instituteerrormap"),
    visibleColumns: ["id", "institute_id", "error_id", "terminal_id", "value"],
    searchableColumns: ["value"],
    listIncludes: [
      { model: models.ErrorDetail, attributes: ["id", "code", "name"], required: false },
      { model: models.Institute, attributes: ["id", "name"], required: false },
      { model: models.Terminal, attributes: ["id", "name"], required: false }
    ],
    sortableColumns: ["id", "createdat"],
    instituteScoped: true,
    requiredFilters: ["institute_id"]
  },
  screenconfig: {
    model: models.ScreenConfig,
    featureName: featureFor("screenconfig"),
    visibleColumns: ["id", "institute_id", "terminal_id", "value"],
    searchableColumns: ["value"],
    sortableColumns: ["id", "createdat"],
    instituteScoped: true,
    requiredFilters: ["institute_id"]
  },
  flowconfig: {
    model: models.FlowConfig,
    featureName: featureFor("flowconfig"),
    visibleColumns: ["id", "institute_id", "terminal_id", "value"],
    searchableColumns: ["value"],
    sortableColumns: ["id", "createdat"],
    instituteScoped: true,
    requiredFilters: ["institute_id"]
  },
  terminal: {
    model: models.Terminal,
    featureName: featureFor("terminal"),
    visibleColumns: ["id", "institute_id", "name", "status"],
    searchableColumns: ["name"],
    sortableColumns: ["id", "name", "createdat"],
    instituteScoped: true,
    optionalInstituteFilter: true
  },
  transaction: {
    model: models.Transaction,
    featureName: featureFor("transaction"),
    visibleColumns: [
      "id",
      "institute_id",
      "terminal_id",
      "type",
      "cardid",
      "bookid",
      "title",
      "duedate",
      "fine",
      "status",
      "remarks"
    ],
    searchableColumns: ["cardid", "bookid", "title", "status"],
    sortableColumns: ["id", "createdat", "duedate"],
    instituteScoped: true,
    requiredFilters: ["institute_id"]
  }
};

export const getTableConfig = (table) => tableRegistry[table];
