import { MANAGE } from "../../../common/constants/permissions.js";

/**
 * CRUD table → feature + action bpermission (manage / default-settings modules).
 */
export const tableCrudPermissions = {
  users: {
    feature: MANAGE.users.feature,
    GET: MANAGE.users.view,
    POST: MANAGE.users.create,
    PUT: MANAGE.users.update,
    PATCH: MANAGE.users.update,
    DELETE: MANAGE.users.delete
  },
  institute: {
    feature: MANAGE.institutes.feature,
    GET: MANAGE.institutes.view,
    POST: MANAGE.institutes.create,
    PUT: MANAGE.institutes.edit,
    PATCH: MANAGE.institutes.edit,
    DELETE: MANAGE.institutes.delete
  },
  role: {
    feature: MANAGE.role.feature,
    GET: MANAGE.role.view,
    POST: MANAGE.role.create,
    PUT: MANAGE.role.update,
    PATCH: MANAGE.role.update,
    DELETE: MANAGE.role.delete
  },
  sidebar: {
    feature: MANAGE.sidebar.feature,
    GET: MANAGE.sidebar.view,
    POST: MANAGE.sidebar.create,
    PUT: MANAGE.sidebar.edit,
    PATCH: MANAGE.sidebar.edit,
    DELETE: MANAGE.sidebar.delete
  },
  fpermissions: {
    feature: MANAGE.permission.feature,
    GET: MANAGE.permission.view,
    POST: MANAGE.permission.create,
    PUT: MANAGE.permission.edit,
    PATCH: MANAGE.permission.edit,
    DELETE: MANAGE.permission.delete
  },
  bpermissions: {
    feature: MANAGE.bpermission.feature,
    GET: MANAGE.bpermission.view,
    POST: MANAGE.bpermission.create,
    PUT: MANAGE.bpermission.edit,
    PATCH: MANAGE.bpermission.edit,
    DELETE: MANAGE.bpermission.delete
  },
  businesssettings: {
    feature: MANAGE.businessSettings.feature,
    GET: MANAGE.businessSettings.view,
    POST: MANAGE.businessSettings.create,
    PUT: MANAGE.businessSettings.edit,
    PATCH: MANAGE.businessSettings.edit,
    DELETE: MANAGE.businessSettings.delete
  },
  businessinstitute: {
    feature: MANAGE.businessSettings.feature,
    GET: MANAGE.businessSettings.view,
    POST: MANAGE.businessSettings.create,
    PUT: MANAGE.businessSettings.update,
    PATCH: MANAGE.businessSettings.update,
    DELETE: MANAGE.businessSettings.delete
  },
  institutesidebarsettings: {
    feature: MANAGE.institutesidebarsettings.feature,
    GET: MANAGE.institutesidebarsettings.view,
    POST: MANAGE.institutesidebarsettings.create,
    PUT: MANAGE.institutesidebarsettings.update,
    PATCH: MANAGE.institutesidebarsettings.update,
    DELETE: MANAGE.institutesidebarsettings.delete
  },
  errordetail: {
    feature: MANAGE.errorDetail.feature,
    GET: MANAGE.errorDetail.view,
    POST: MANAGE.errorDetail.create,
    PUT: MANAGE.errorDetail.edit,
    PATCH: MANAGE.errorDetail.edit,
    DELETE: MANAGE.errorDetail.delete
  },
  instituteerrormap: {
    feature: MANAGE.instituteerrormap.feature,
    GET: MANAGE.instituteerrormap.view,
    POST: MANAGE.instituteerrormap.create,
    PUT: MANAGE.instituteerrormap.update,
    PATCH: MANAGE.instituteerrormap.update,
    DELETE: MANAGE.instituteerrormap.delete
  },
  screenconfig: {
    feature: MANAGE.screenconfig.feature,
    GET: MANAGE.screenconfig.view,
    POST: MANAGE.screenconfig.create,
    PUT: MANAGE.screenconfig.edit,
    PATCH: MANAGE.screenconfig.edit,
    DELETE: MANAGE.screenconfig.delete
  },
  flowconfig: {
    feature: MANAGE.flowconfig.feature,
    GET: MANAGE.flowconfig.view,
    POST: MANAGE.flowconfig.create,
    PUT: MANAGE.flowconfig.edit,
    PATCH: MANAGE.flowconfig.edit,
    DELETE: MANAGE.flowconfig.delete
  },
  terminal: {
    feature: MANAGE.terminal.feature,
    GET: MANAGE.terminal.view,
    POST: MANAGE.terminal.create,
    PUT: MANAGE.terminal.edit,
    PATCH: MANAGE.terminal.edit,
    DELETE: MANAGE.terminal.delete
  },
  transaction: {
    feature: "Issue",
    GET: "Viewdashboard",
    POST: "Viewdashboard",
    PUT: "Viewdashboard",
    PATCH: "Viewdashboard",
    DELETE: "Viewdashboard"
  }
};

export const getCrudPermission = (table, method) => {
  const config = tableCrudPermissions[table];
  if (!config) {
    return null;
  }
  const businessPermission = config[method];
  if (!businessPermission) {
    return null;
  }
  return {
    feature: config.feature,
    businessPermission
  };
};
