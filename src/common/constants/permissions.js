/**
 * Canonical permission names — must match fpermissions.name / bpermissions.name in DB.
 * Pattern: {module}.{resource}.{action}
 */

export const FEATURES = {
  manage: "Manage",
  controlSettings: "Control Settings",
  defaultSettings: "Default Settings",
  dashboard: "Dashboard",
  issue: "Issue",
  return: "Return",
  renew: "Renew",
  accounts: "Accounts",
  reports: "Reports",
  users: "Users",
  role: "Role",
  institutes: "Institutes",
  permission: "Permission",
  bpermission: "Bpermission",
  terminal: "Terminal",
  businessSettings: "Business Settings",
  sidebar: "Sidebar",
  errorDetail: "Error Detail",
  jsonSettings: "Json Settings",
  institutesidebarsettings: "Institutesidebarsettings",
  screenconfig: "Screenconfig",
  viewflowconfig: "Viewflowconfig",
  viewinstituteerrormap: "Viewinstituteerrormap",
  tagging: "Tagging"
};

/** /api/v1/config/* — children of Control Settings */
export const CONTROL_SETTINGS = {
  businessSettings: {
    view: "control-settings.business-settings.view",
    edit: "control-settings.business-settings.edit"
  },
  sidebar: {
    view: "control-settings.sidebar.view"
  },
  screen: {
    view: "control-settings.screen.view",
    edit: "control-settings.screen.edit"
  },
  flow: {
    view: "control-settings.flow.view",
    edit: "control-settings.flow.edit"
  },
  permissions: {
    view: "control-settings.permissions.view"
  },
  instituteErrorMap: {
    view: "control-settings.institute-error-map.view",
    edit: "control-settings.institute-error-map.edit"
  },
  instituteSidebarSettings: {
    view: "control-settings.institute-sidebar-settings.view",
    edit: "control-settings.institute-sidebar-settings.edit"
  }
};

/** Manage / CRUD modules — legacy names until full migration */
export const MANAGE = {
  users: {
    feature: FEATURES.users,
    view: "Viewuser",
    create: "Adduser",
    edit: "Edituser",
    delete: "Deleteuser",
    update: "Updateuser"
  },
  role: {
    feature: FEATURES.role,
    view: "Viewrole",
    create: "Addrole",
    update: "Updaterole",
    delete: "Deleterole"
  },
  institutes: {
    feature: FEATURES.institutes,
    view: "Viewinstitutes",
    create: "Addinstitutes",
    edit: "Editinstitutes",
    delete: "Deleteinstitutes"
  },
  permission: {
    feature: FEATURES.permission,
    view: "Viewfpermissions",
    create: "Addfpermissions",
    edit: "Editfpermissions",
    delete: "Deletefpermissions",
    update: "Updatefpermission"
  },
  bpermission: {
    feature: FEATURES.bpermission,
    view: "Viewbpermissions",
    create: "Addbpermissions",
    edit: "Editbpermissions",
    delete: "Deletebpermissions"
  },
  sidebar: {
    feature: FEATURES.sidebar,
    view: "Viewsidebar",
    create: "Addsidebar",
    edit: "Editsidebar",
    delete: "Deletesidebar"
  },
  businessSettings: {
    feature: FEATURES.businessSettings,
    view: "Viewbusinesssettings",
    create: "Addbusinesssettings",
    edit: "Editbusinesssetting",
    delete: "Deletebusinesssettings",
    update: "Updatebusinesssettings"
  },
  jsonSettings: {
    feature: FEATURES.jsonSettings,
    view: "Viewjsonsettings",
    edit: "Editjsonsettings",
    update: "Updatejsonsettings"
  },
  errorDetail: {
    feature: FEATURES.errorDetail,
    view: "Viewerrordetail",
    create: "Adderrordetail",
    edit: "Editerrordetail",
    delete: "Deleteerrordetail"
  },
  terminal: {
    feature: FEATURES.terminal,
    view: "Viewterminal",
    create: "Addterminal",
    edit: "Editterminal",
    delete: "Deleteterminal"
  },
  institutesidebarsettings: {
    feature: FEATURES.institutesidebarsettings,
    view: "Viewinstitutesidebarsettings",
    create: "Addinstitutesidebarsettings",
    edit: "Editinstitutesidebarsettings",
    delete: "Deleteinstitutesidebarsettings",
    update: "Updateinstitutesidebarsettings"
  },
  screenconfig: {
    feature: FEATURES.screenconfig,
    view: "Viewscreenconfig",
    create: "Addscreenconfig",
    edit: "Editscreenconfig",
    delete: "Deletescreenconfig"
  },
  flowconfig: {
    feature: FEATURES.viewflowconfig,
    view: "Viewflowconfig",
    create: "Addflowconfig",
    edit: "Editflowconfig",
    delete: "Deleteflowconfig"
  },
  instituteerrormap: {
    feature: FEATURES.viewinstituteerrormap,
    view: "Viewinstituteerrormap",
    create: "Addinstituteerrormap",
    edit: "Editinstituteerrormap",
    delete: "Deleteinstituteerrormap",
    update: "Updateinstituteerrormap"
  }
};

export const RUNTIME = {
  dashboard: { feature: FEATURES.dashboard, view: "Viewdashboard" },
  issue: { feature: FEATURES.issue, view: "Viewdashboard" },
  reports: { feature: FEATURES.reports, view: "Report" }
};

export const TAGGING = {
  feature: FEATURES.tagging,
  view: "Viewtagging",
  write: "Writetagging"
};

/** Old DB names → canonical control-settings names */
export const CONTROL_SETTINGS_RENAME_MAP = {
  Viewcontrolbusinesssettings: CONTROL_SETTINGS.businessSettings.view,
  Editcontrolbusinesssetting: CONTROL_SETTINGS.businessSettings.edit,
  Viewcontrolsidebar: CONTROL_SETTINGS.sidebar.view,
  Viewcontrolscreenconfig: CONTROL_SETTINGS.screen.view,
  Editcontrolscreenconfig: CONTROL_SETTINGS.screen.edit,
  Viewcontrolflowconfig: CONTROL_SETTINGS.flow.view,
  Editcontrolflowconfig: CONTROL_SETTINGS.flow.edit,
  Viewcontrolfpermissions: CONTROL_SETTINGS.permissions.view,
  Viewcontrolinstituteerrormap: CONTROL_SETTINGS.instituteErrorMap.view,
  Editcontrolinstituteerrormap: CONTROL_SETTINGS.instituteErrorMap.edit,
  Viewcontrolinstitutesidebarsettings: CONTROL_SETTINGS.instituteSidebarSettings.view,
  Editcontrolinstitutesidebarsettings: CONTROL_SETTINGS.instituteSidebarSettings.edit
};
