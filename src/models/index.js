import { DataTypes } from "sequelize";
import { sequelize } from "../config/database.js";
import { FinePayment } from "./FinePayment.js";

const auditColumns = {
  createdat: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  lastmodifiedat: { type: DataTypes.DATE, allowNull: true },
  createdby: { type: DataTypes.BIGINT, allowNull: true },
  lastmodifiedby: { type: DataTypes.BIGINT, allowNull: true }
};

export const Institute = sequelize.define(
  "institute",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(200), allowNull: false, unique: true },
    status: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    ...auditColumns
  },
  { tableName: "institute" }
);

export const Role = sequelize.define(
  "role",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(150), allowNull: false, unique: true },
    issuperadmin: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    status: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    ...auditColumns
  },
  { tableName: "role" }
);

export const User = sequelize.define(
  "users",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    username: { type: DataTypes.STRING(150), allowNull: false, unique: true },
    password: { type: DataTypes.STRING(255), allowNull: false },
    email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
    mobileno: { type: DataTypes.STRING(15), allowNull: false, unique: true },
    image: { type: DataTypes.TEXT, allowNull: true },
    status: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    role_id: { type: DataTypes.BIGINT, allowNull: false },
    ...auditColumns,
    deletedat: { type: DataTypes.DATE, allowNull: true }
  },
  { tableName: "users", paranoid: true, deletedAt: "deletedat", createdAt: false, updatedAt: false }
);

export const UsersInstituteMap = sequelize.define(
  "usersinstitutemap",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    users_id: { type: DataTypes.BIGINT, allowNull: false },
    institute_id: { type: DataTypes.BIGINT, allowNull: false },
    ...auditColumns
  },
  {
    tableName: "usersinstitutemap",
    indexes: [{ unique: true, fields: ["users_id", "institute_id"] }]
  }
);

export const UserLog = sequelize.define(
  "userslog",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    users_id: { type: DataTypes.BIGINT, allowNull: false },
    logintime: { type: DataTypes.DATE, allowNull: false },
    logouttime: { type: DataTypes.DATE, allowNull: true },
    ...auditColumns
  },
  { tableName: "userslog" }
);

export const Sidebar = sequelize.define(
  "sidebar",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(150), allowNull: false },
    icon: { type: DataTypes.STRING(100), allowNull: true },
    navigationtype: { type: DataTypes.STRING(255), allowNull: true },
    flow: { type: DataTypes.STRING(255), allowNull: true },
    route: { type: DataTypes.STRING(255), allowNull: true },
    value: { type: DataTypes.STRING(255), allowNull: true },
    parent_id: { type: DataTypes.BIGINT, allowNull: true },
    fpermissions_id: { type: DataTypes.BIGINT, allowNull: true },
    status: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    ...auditColumns
  },
  { tableName: "sidebar", indexes: [{ unique: true, fields: ["name", "parent_id"] }] }
);

export const FPermission = sequelize.define(
  "fpermissions",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(150), allowNull: false },
    parent_id: { type: DataTypes.BIGINT, allowNull: true },
    status: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    ...auditColumns
  },
  { tableName: "fpermissions", indexes: [{ unique: true, fields: ["name", "parent_id"] }] }
);

export const BPermission = sequelize.define(
  "bpermissions",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(150), allowNull: false, unique: true },
    status: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    ...auditColumns
  },
  { tableName: "bpermissions" }
);

export const RoleFPermission = sequelize.define(
  "rolefpermissions",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    role_id: { type: DataTypes.BIGINT, allowNull: false },
    fpermissions_id: { type: DataTypes.BIGINT, allowNull: false },
    ...auditColumns
  },
  {
    tableName: "rolefpermissions",
    indexes: [{ unique: true, fields: ["role_id", "fpermissions_id"] }]
  }
);

export const FBPermission = sequelize.define(
  "fbpermissions",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    fpermission_id: { type: DataTypes.BIGINT, allowNull: false },
    bpermission_id: { type: DataTypes.BIGINT, allowNull: false },
    ...auditColumns
  },
  {
    tableName: "fbpermissions",
    indexes: [{ unique: true, fields: ["fpermission_id", "bpermission_id"] }]
  }
);

export const BusinessSetting = sequelize.define(
  "businesssettings",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(150), allowNull: false },
    value: { type: DataTypes.STRING(500), allowNull: true },
    data_type: {
      type: DataTypes.ENUM("string", "number", "boolean", "json", "options"),
      allowNull: true
    },
    options: { type: DataTypes.STRING(500), allowNull: true },
    parent_id: { type: DataTypes.BIGINT, allowNull: true },
    status: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    ...auditColumns
  },
  { tableName: "businesssettings", indexes: [{ unique: true, fields: ["name", "parent_id"] }] }
);

export const BusinessInstitute = sequelize.define(
  "businessinstitute",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    business_id: { type: DataTypes.BIGINT, allowNull: false },
    institute_id: { type: DataTypes.BIGINT, allowNull: false },
    terminal_id: { type: DataTypes.BIGINT, allowNull: true },
    value: { type: DataTypes.TEXT, allowNull: true },
    ...auditColumns
  },
  {
    tableName: "businessinstitute",
    indexes: [{ unique: true, fields: ["business_id", "institute_id", "terminal_id"] }]
  }
);

export const Terminal = sequelize.define(
  "terminal",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    institute_id: { type: DataTypes.BIGINT, allowNull: false },
    name: { type: DataTypes.STRING(150), allowNull: false },
    status: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    ...auditColumns
  },
  {
    tableName: "terminal",
    indexes: [{ unique: true, fields: ["institute_id", "name"] }]
  }
);

export const InstituteSidebarSetting = sequelize.define(
  "institutesidebarsettings",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    institute_id: { type: DataTypes.BIGINT, allowNull: false },
    sidebar_id: { type: DataTypes.BIGINT, allowNull: false },
    terminal_id: { type: DataTypes.BIGINT, allowNull: true },
    name: { type: DataTypes.STRING(150), allowNull: false },
    value: { type: DataTypes.STRING(255), allowNull: true },
    navigationtype: {
      type: DataTypes.ENUM("flow", "route", "group"),
      allowNull: false
    },
    flow: { type: DataTypes.STRING(255), allowNull: true },
    route: { type: DataTypes.STRING(255), allowNull: true },
    ...auditColumns
  },
  {
    tableName: "institutesidebarsettings",
    indexes: [{ unique: true, fields: ["institute_id", "sidebar_id", "terminal_id"] }]
  }
);

export const ErrorDetail = sequelize.define(
  "errordetail",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    code: { type: DataTypes.STRING(150), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(255), allowNull: false },
    status: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    ...auditColumns
  },
  { tableName: "errordetail" }
);

export const InstituteErrorMap = sequelize.define(
  "instituteerrormap",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    institute_id: { type: DataTypes.BIGINT, allowNull: false },
    terminal_id: { type: DataTypes.BIGINT, allowNull: true },
    error_id: { type: DataTypes.BIGINT, allowNull: false },
    value: { type: DataTypes.STRING(500), allowNull: false },
    ...auditColumns
  },
  {
    tableName: "instituteerrormap",
    indexes: [{ unique: true, fields: ["institute_id", "error_id", "terminal_id"] }]
  }
);

export const ScreenConfig = sequelize.define(
  "screenconfig",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    institute_id: { type: DataTypes.BIGINT, allowNull: false },
    terminal_id: { type: DataTypes.BIGINT, allowNull: true },
    value: { type: DataTypes.TEXT, allowNull: false },
    ...auditColumns
  },
  {
    tableName: "screenconfig",
    indexes: [{ unique: true, fields: ["institute_id", "terminal_id"] }]
  }
);

export const FlowConfig = sequelize.define(
  "flowconfig",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    institute_id: { type: DataTypes.BIGINT, allowNull: false },
    terminal_id: { type: DataTypes.BIGINT, allowNull: true },
    value: { type: DataTypes.TEXT, allowNull: false },
    ...auditColumns
  },
  {
    tableName: "flowconfig",
    indexes: [{ unique: true, fields: ["institute_id", "terminal_id"] }]
  }
);

export const JsonSetting = sequelize.define(
  "jsonsettings",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    name: { type: DataTypes.STRING(255), allowNull: false, defaultValue: "" },
    value: { type: DataTypes.TEXT, allowNull: false },
    ...auditColumns
  },
  { tableName: "jsonsettings" }
);

export const Transaction = sequelize.define(
  "transaction",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    institute_id: { type: DataTypes.BIGINT, allowNull: false },
    terminal_id: { type: DataTypes.BIGINT, allowNull: true },
    type: { type: DataTypes.STRING(50), allowNull: false },
    cardid: { type: DataTypes.STRING(150), allowNull: false },
    bookid: { type: DataTypes.STRING(150), allowNull: false },
    title: { type: DataTypes.STRING(255), allowNull: false },
    duedate: { type: DataTypes.DATE, allowNull: true },
    fine: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    status: {
      type: DataTypes.ENUM("issue", "return", "renew", "fail"),
      allowNull: false
    },
    remarks: { type: DataTypes.STRING(500), allowNull: true },
    ...auditColumns
  },
  {
    tableName: "transaction",
    indexes: [{ fields: ["cardid"] }, { fields: ["bookid"] }, { fields: ["createdat"] }]
  }
);

export const CentralAdminLog = sequelize.define(
  "centraladminlog",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    institute_id: { type: DataTypes.BIGINT, allowNull: true },
    terminal_id: { type: DataTypes.BIGINT, allowNull: true },
    functionality: { type: DataTypes.STRING(50), allowNull: false },
    itemid: { type: DataTypes.STRING(150), allowNull: false },
    patronid: { type: DataTypes.STRING(150), allowNull: false, defaultValue: "" },
    title: { type: DataTypes.STRING(500), allowNull: false, defaultValue: "" },
    duedate: { type: DataTypes.STRING(50), allowNull: true },
    api_status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: "False" },
    remarks: { type: DataTypes.STRING(500), allowNull: true },
    system: { type: DataTypes.STRING(150), allowNull: false },
    branch: { type: DataTypes.STRING(255), allowNull: false },
    university: { type: DataTypes.STRING(150), allowNull: false },
    transaction_datetime: { type: DataTypes.STRING(30), allowNull: false },
    sync_status: {
      type: DataTypes.ENUM("success", "failed", "skipped"),
      allowNull: false,
      defaultValue: "failed"
    },
    sync_error: { type: DataTypes.TEXT, allowNull: true },
    request_payload: { type: DataTypes.JSON, allowNull: true },
    response_payload: { type: DataTypes.JSON, allowNull: true },
    ...auditColumns
  },
  {
    tableName: "centraladminlog",
    indexes: [
      { fields: ["institute_id"] },
      { fields: ["functionality"] },
      { fields: ["itemid"] },
      { fields: ["sync_status"] },
      { fields: ["createdat"] }
    ]
  }
);

export const RefreshToken = sequelize.define(
  "refreshtokens",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    users_id: { type: DataTypes.BIGINT, allowNull: false },
    token: { type: DataTypes.STRING(600), allowNull: false, unique: true },
    expiresat: { type: DataTypes.DATE, allowNull: false },
    isrevoked: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    ...auditColumns
  },
  { tableName: "refreshtokens", indexes: [{ fields: ["users_id"] }, { fields: ["expiresat"] }] }
);

export const PasswordResetToken = sequelize.define(
  "passwordresettokens",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    users_id: { type: DataTypes.BIGINT, allowNull: false },
    token_hash: { type: DataTypes.STRING(128), allowNull: false, unique: true },
    expiresat: { type: DataTypes.DATE, allowNull: false },
    isused: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    usedat: { type: DataTypes.DATE, allowNull: true },
    ...auditColumns
  },
  {
    tableName: "passwordresettokens",
    indexes: [{ fields: ["users_id"] }, { fields: ["expiresat"] }]
  }
);

export const AuditLog = sequelize.define(
  "auditlogs",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    users_id: { type: DataTypes.BIGINT, allowNull: true },
    action: { type: DataTypes.STRING(100), allowNull: false },
    entity_name: { type: DataTypes.STRING(100), allowNull: false },
    entity_id: { type: DataTypes.BIGINT, allowNull: true },
    payload: { type: DataTypes.JSON, allowNull: true },
    ipaddress: { type: DataTypes.STRING(60), allowNull: true },
    useragent: { type: DataTypes.STRING(300), allowNull: true },
    ...auditColumns
  },
  { tableName: "auditlogs", indexes: [{ fields: ["users_id"] }, { fields: ["action"] }] }
);

export const LmsConfig = sequelize.define(
  "lmsconfig",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    institute_id: { type: DataTypes.BIGINT, allowNull: false },
    communication_type: { type: DataTypes.STRING(30), allowNull: false, defaultValue: "SIP" },
    host: { type: DataTypes.STRING(255), allowNull: false },
    port: { type: DataTypes.INTEGER, allowNull: false },
    username: { type: DataTypes.STRING(150), allowNull: true },
    password: { type: DataTypes.STRING(255), allowNull: true },
    timeout_ms: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 3000 },
    retry_limit: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 2 },
    checksum_enabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    status: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    ...auditColumns
  },
  {
    tableName: "lmsconfig",
    indexes: [{ unique: true, fields: ["institute_id", "communication_type"] }]
  }
);

User.belongsTo(Role, { foreignKey: "role_id" });
Role.hasMany(User, { foreignKey: "role_id" });

UsersInstituteMap.belongsTo(User, { foreignKey: "users_id" });
UsersInstituteMap.belongsTo(Institute, { foreignKey: "institute_id" });

UserLog.belongsTo(User, { foreignKey: "users_id" });

FPermission.belongsTo(FPermission, { foreignKey: "parent_id", as: "parent" });
Sidebar.belongsTo(Sidebar, { foreignKey: "parent_id", as: "parent" });
Sidebar.belongsTo(FPermission, { foreignKey: "fpermissions_id" });

RoleFPermission.belongsTo(Role, { foreignKey: "role_id" });
RoleFPermission.belongsTo(FPermission, { foreignKey: "fpermissions_id" });
FBPermission.belongsTo(FPermission, { foreignKey: "fpermission_id" });
FBPermission.belongsTo(BPermission, { foreignKey: "bpermission_id" });

BusinessInstitute.belongsTo(BusinessSetting, { foreignKey: "business_id" });
BusinessInstitute.belongsTo(Institute, { foreignKey: "institute_id" });
BusinessInstitute.belongsTo(Terminal, { foreignKey: "terminal_id" });

InstituteSidebarSetting.belongsTo(Institute, { foreignKey: "institute_id" });
InstituteSidebarSetting.belongsTo(Sidebar, { foreignKey: "sidebar_id" });
InstituteSidebarSetting.belongsTo(Terminal, { foreignKey: "terminal_id" });

InstituteErrorMap.belongsTo(Institute, { foreignKey: "institute_id" });
InstituteErrorMap.belongsTo(Terminal, { foreignKey: "terminal_id" });
InstituteErrorMap.belongsTo(ErrorDetail, { foreignKey: "error_id" });

ScreenConfig.belongsTo(Institute, { foreignKey: "institute_id" });
ScreenConfig.belongsTo(Terminal, { foreignKey: "terminal_id" });
FlowConfig.belongsTo(Institute, { foreignKey: "institute_id" });
FlowConfig.belongsTo(Terminal, { foreignKey: "terminal_id" });

Terminal.belongsTo(Institute, { foreignKey: "institute_id" });
Transaction.belongsTo(Institute, { foreignKey: "institute_id" });
Transaction.belongsTo(Terminal, { foreignKey: "terminal_id" });
CentralAdminLog.belongsTo(Institute, { foreignKey: "institute_id" });
CentralAdminLog.belongsTo(Terminal, { foreignKey: "terminal_id" });
CentralAdminLog.belongsTo(User, { foreignKey: "createdby", as: "creator" });
CentralAdminLog.belongsTo(User, { foreignKey: "lastmodifiedby", as: "modifier" });
RefreshToken.belongsTo(User, { foreignKey: "users_id" });
PasswordResetToken.belongsTo(User, { foreignKey: "users_id" });
AuditLog.belongsTo(User, { foreignKey: "users_id" });
// LmsConfig.belongsTo(Institute, { foreignKey: "institute_id" });

export default {
  sequelize,
  Institute,
  Role,
  User,
  UsersInstituteMap,
  UserLog,
  Sidebar,
  FPermission,
  BPermission,
  RoleFPermission,
  FBPermission,
  BusinessSetting,
  BusinessInstitute,
  InstituteSidebarSetting,
  ErrorDetail,
  InstituteErrorMap,
  ScreenConfig,
  FlowConfig,
  JsonSetting,
  Terminal,
  Transaction,
  CentralAdminLog,
  RefreshToken,
  PasswordResetToken,
  AuditLog,
  LmsConfig,
  FinePayment
};
