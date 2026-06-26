import models from "../../../models/index.js";

export const tableModelRegistry = {
  users: models.User,
  userslog: models.UserLog,
  institute: models.Institute,
  usersinstitutemap: models.UsersInstituteMap,
  role: models.Role,
  sidebar: models.Sidebar,
  fpermissions: models.FPermission,
  rolefpermissions: models.RoleFPermission,
  bpermissions: models.BPermission,
  fbpermissions: models.FBPermission,
  businesssettings: models.BusinessSetting,
  businessinstitute: models.BusinessInstitute,
  institutesidebarsettings: models.InstituteSidebarSetting,
  errordetail: models.ErrorDetail,
  instituteerrormap: models.InstituteErrorMap,
  screenconfig: models.ScreenConfig,
  flowconfig: models.FlowConfig,
  terminal: models.Terminal,
  transaction: models.Transaction,
  refreshtokens: models.RefreshToken,
  auditlogs: models.AuditLog,
  lmsconfig: models.LmsConfig
};
