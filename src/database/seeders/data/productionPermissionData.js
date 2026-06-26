import { CONTROL_SETTINGS, FEATURES } from "../../../common/constants/permissions.js";

/**
 * Production RBAC seed data — names must match src/common/constants/permissions.js
 */

const controlSettingsBpermNames = Object.values(CONTROL_SETTINGS).flatMap((group) =>
  Object.values(group)
);

export const PROD_BPERMISSION_NAMES = [
  "Viewuser",
  "Addfpermissions",
  "Viewfpermissions",
  "Editfpermissions",
  "Deletefpermissions",
  "Addbpermissions",
  "Viewbpermissions",
  "Editbpermissions",
  "Deletebpermissions",
  "Updaterole",
  "Viewrole",
  "Addrole",
  "Deleterole",
  "Editinstitutes",
  "Deleteinstitutes",
  "Addinstitutes",
  "Viewterminal",
  "Addterminal",
  "Editterminal",
  "Deleteterminal",
  "Viewsidebar",
  "Addsidebar",
  "Editsidebar",
  "Deletesidebar",
  "Viewbusinesssettings",
  "Addbusinesssettings",
  "Editbusinesssetting",
  "Deletebusinesssettings",
  "Viewerrordetail",
  "Editerrordetail",
  "Deleteerrordetail",
  "Adderrordetail",
  "Updatefpermission",
  "Viewinstitutesidebarsettings",
  "Editinstitutesidebarsettings",
  "Deleteinstitutesidebarsettings",
  "Viewscreenconfig",
  "Editscreenconfig",
  "Deletescreenconfig",
  "Viewflowconfig",
  "Editflowconfig",
  "Deleteflowconfig",
  "Viewinstituteerrormap",
  "Editinstituteerrormap",
  "Deleteinstituteerrormap",
  "Addinstituteerrormap",
  "Addflowconfig",
  "Addscreenconfig",
  "Addinstitutesidebarsettings",
  "Updateinstitutesidebarsettings",
  "Updateinstituteerrormap",
  "Updatebusinesssettings",
  "Updateinstitutesidebar",
  "Viewinstitutes",
  "Adduser",
  "Edituser",
  "Deleteuser",
  "Updateuser",
  "Addbusinesssetting",
  "Viewdashboard",
  "Report",
  "Viewjsonsettings",
  "Editjsonsettings",
  "Updatejsonsettings",
  "Viewcenter",
  ...controlSettingsBpermNames
];

/** Top-level fpermissions (insert first) */
export const PROD_FPERMISSION_ROOT_NAMES = [
  FEATURES.manage,
  FEATURES.controlSettings,
  FEATURES.issue,
  FEATURES.return,
  FEATURES.renew,
  FEATURES.accounts,
  FEATURES.dashboard,
  FEATURES.reports
];

/** Children of Manage */
export const PROD_FPERMISSION_MANAGE_CHILDREN = [
  FEATURES.users,
  FEATURES.role,
  FEATURES.permission,
  FEATURES.bpermission,
  FEATURES.institutes,
  FEATURES.terminal,
  FEATURES.defaultSettings,
  FEATURES.institutesidebarsettings,
  FEATURES.screenconfig,
  FEATURES.viewflowconfig,
  FEATURES.viewinstituteerrormap
];

/** Children of Default Settings (manage sidebar group) */
export const PROD_FPERMISSION_DEFAULT_SETTINGS_CHILDREN = [
  FEATURES.sidebar,
  FEATURES.errorDetail,
  FEATURES.businessSettings,
  FEATURES.jsonSettings
];

/** Direct children of Control Settings (/api/v1/config) */
export const PROD_CONTROL_SETTINGS_ACTIONS = Object.values(CONTROL_SETTINGS).flatMap((group) =>
  Object.values(group)
);

/** [actionName, parentFeatureName] */
export const PROD_FPERMISSION_ACTIONS = [
  ["Addfpermissions", FEATURES.permission],
  ["Viewfpermissions", FEATURES.permission],
  ["Editfpermissions", FEATURES.permission],
  ["Deletefpermissions", FEATURES.permission],
  ["Updatefpermission", FEATURES.permission],
  ["Addbpermissions", FEATURES.bpermission],
  ["Viewbpermissions", FEATURES.bpermission],
  ["Editbpermissions", FEATURES.bpermission],
  ["Deletebpermissions", FEATURES.bpermission],
  ["Addrole", FEATURES.role],
  ["Viewrole", FEATURES.role],
  ["Updaterole", FEATURES.role],
  ["Deleterole", FEATURES.role],
  ["Adduser", FEATURES.users],
  ["Viewuser", FEATURES.users],
  ["Edituser", FEATURES.users],
  ["Deleteuser", FEATURES.users],
  ["Updateuser", FEATURES.users],
  ["Addinstitutes", FEATURES.institutes],
  ["Viewinstitutes", FEATURES.institutes],
  ["Editinstitutes", FEATURES.institutes],
  ["Deleteinstitutes", FEATURES.institutes],
  ["Addterminal", FEATURES.terminal],
  ["Viewterminal", FEATURES.terminal],
  ["Editterminal", FEATURES.terminal],
  ["Deleteterminal", FEATURES.terminal],
  ["Addsidebar", FEATURES.sidebar],
  ["Viewsidebar", FEATURES.sidebar],
  ["Editsidebar", FEATURES.sidebar],
  ["Deletesidebar", FEATURES.sidebar],
  ["Viewbusinesssettings", FEATURES.businessSettings],
  ["Addbusinesssettings", FEATURES.businessSettings],
  ["Editbusinesssetting", FEATURES.businessSettings],
  ["Deletebusinesssettings", FEATURES.businessSettings],
  ["Updatebusinesssettings", FEATURES.businessSettings],
  ["Addbusinesssetting", FEATURES.businessSettings],
  ["Viewerrordetail", FEATURES.errorDetail],
  ["Adderrordetail", FEATURES.errorDetail],
  ["Editerrordetail", FEATURES.errorDetail],
  ["Deleteerrordetail", FEATURES.errorDetail],
  ["Viewjsonsettings", FEATURES.jsonSettings],
  ["Editjsonsettings", FEATURES.jsonSettings],
  ["Updatejsonsettings", FEATURES.jsonSettings],
  ["Viewinstitutesidebarsettings", FEATURES.institutesidebarsettings],
  ["Addinstitutesidebarsettings", FEATURES.institutesidebarsettings],
  ["Editinstitutesidebarsettings", FEATURES.institutesidebarsettings],
  ["Deleteinstitutesidebarsettings", FEATURES.institutesidebarsettings],
  ["Updateinstitutesidebarsettings", FEATURES.institutesidebarsettings],
  ["Updateinstitutesidebar", FEATURES.institutesidebarsettings],
  ["Viewscreenconfig", FEATURES.screenconfig],
  ["Addscreenconfig", FEATURES.screenconfig],
  ["Editscreenconfig", FEATURES.screenconfig],
  ["Deletescreenconfig", FEATURES.screenconfig],
  ["Addflowconfig", FEATURES.viewflowconfig],
  ["Editflowconfig", FEATURES.viewflowconfig],
  ["Deleteflowconfig", FEATURES.viewflowconfig],
  ["Addinstituteerrormap", FEATURES.viewinstituteerrormap],
  ["Editinstituteerrormap", FEATURES.viewinstituteerrormap],
  ["Deleteinstituteerrormap", FEATURES.viewinstituteerrormap],
  ["Updateinstituteerrormap", FEATURES.viewinstituteerrormap],
  ["Viewdashboard", FEATURES.dashboard]
];

export const PROD_SIDEBAR_STEP1_ROOTS = [
  ["Manage", "manage1", "group", null, null, "Manage", null, FEATURES.manage],
  ["Dashboard", "dashboard1", "route", null, "/dashboard", "Dashboard", null, FEATURES.dashboard],
  ["Issue", "issue1", "flow", "issue", null, "Issue", null, FEATURES.issue],
  ["Return", "return1", "flow", "return", null, "Return", null, FEATURES.return],
  ["Renew", "renew1", "route", null, "/renew", "Renew", null, FEATURES.renew],
  ["Accounts", "accounts1", "flow", "accounts", null, "Accounts", null, FEATURES.accounts]
];

export const PROD_SIDEBAR_STEP2_MANAGE_CHILDREN = [
  ["Users", "user1", "route", null, "/manage/user", "Users", "Manage", FEATURES.users],
  ["Roles", "role1", "route", null, "/manage/role", "Roles", "Manage", FEATURES.role],
  ["Institute", "Institute1", "route", null, "/manage/institute", "Institute", "Manage", FEATURES.institutes],
  ["Permissions", "Permissions1", "route", null, "/manage/fpermissions", "Permissions", "Manage", FEATURES.permission],
  ["Bpermissions", "BPermissions1", "route", null, "/manage/bpermissions", "Bpermissions", "Manage", FEATURES.bpermission],
  ["Terminal", "terminal1", "route", null, "/manage/terminal", "Terminal", "Manage", FEATURES.terminal],
  ["Control Settings", "control settings1", "route", null, "/control-settings", "Control Settings", "Manage", FEATURES.controlSettings]
];

export const PROD_SIDEBAR_STEP3_DEFAULT_GROUP = [
  ["Default Settings", "default settings", "group", null, null, "Default Settings", "Manage", FEATURES.defaultSettings]
];

export const PROD_SIDEBAR_STEP4_DEFAULT_CHILDREN = [
  ["Sidebar", "sidebar1", "route", null, "/manage/sidebar", "Sidebar", "Default Settings", FEATURES.sidebar],
  ["Error Detail", "Error detail1", "route", null, "/manage/errordetail", "Error Detail", "Default Settings", FEATURES.errorDetail],
  ["Business Settings", "business settings1", "route", null, "/manage/businesssettings", "Business Settings", "Default Settings", FEATURES.businessSettings],
  ["Json Settings", "json settings", "route", null, "/manage/jsonsettings", "JSON Settings", "Default Settings", FEATURES.jsonSettings]
];

export const PROD_SIDEBAR = [
  ...PROD_SIDEBAR_STEP1_ROOTS,
  ...PROD_SIDEBAR_STEP2_MANAGE_CHILDREN,
  ...PROD_SIDEBAR_STEP3_DEFAULT_GROUP,
  ...PROD_SIDEBAR_STEP4_DEFAULT_CHILDREN
];

export const PROD_SIDEBAR_STEPS = [
  PROD_SIDEBAR_STEP1_ROOTS,
  PROD_SIDEBAR_STEP2_MANAGE_CHILDREN,
  PROD_SIDEBAR_STEP3_DEFAULT_GROUP,
  PROD_SIDEBAR_STEP4_DEFAULT_CHILDREN
];
