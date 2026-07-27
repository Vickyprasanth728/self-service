import { DataTypes } from "sequelize";
import { sequelize } from "../../../config/database.js";
import { Institute, Terminal } from "../../../models/index.js";

const auditColumns = {
  createdat: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  lastmodifiedat: { type: DataTypes.DATE, allowNull: true },
  createdby: { type: DataTypes.BIGINT, allowNull: true },
  lastmodifiedby: { type: DataTypes.BIGINT, allowNull: true }
};

export const License = sequelize.define(
  "license",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    license_id: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    institute_id: { type: DataTypes.BIGINT, allowNull: false },
    terminal_id: { type: DataTypes.BIGINT, allowNull: false },
    software_name: { type: DataTypes.STRING(150), allowNull: false },
    hardware_key: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    activation_key: { type: DataTypes.TEXT, allowNull: true },
    activation_server_key: { type: DataTypes.STRING(64), allowNull: true },
    hardware_encrypted: { type: DataTypes.TEXT, allowNull: true },
    machine_id: { type: DataTypes.STRING(150), allowNull: false },
    card_reader_serial: { type: DataTypes.STRING(150), allowNull: true },
    book_reader_serial: { type: DataTypes.STRING(150), allowNull: true },
    agent_version: { type: DataTypes.STRING(150), allowNull: true },
    expiry_date: { type: DataTypes.DATEONLY, allowNull: true },
    status: {
      type: DataTypes.ENUM("ACTIVE", "EXPIRED", "REVOKED", "PENDING"),
      allowNull: false,
      defaultValue: "PENDING"
    },
    ...auditColumns
  },
  {
    tableName: "license",
    timestamps: false
  }
);

export const LicenseAuditLog = sequelize.define(
  "license_audit_log",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    license_id: { type: DataTypes.STRING(50), allowNull: true },
    action: { type: DataTypes.STRING(50), allowNull: false },
    request_payload: { type: DataTypes.TEXT, allowNull: true },
    response_code: { type: DataTypes.STRING(80), allowNull: true },
    ip_address: { type: DataTypes.STRING(64), allowNull: true },
    createdat: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW }
  },
  {
    tableName: "license_audit_log",
    timestamps: false
  }
);

export const LicenseRenew = sequelize.define(
  "license_renew",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    license_id: { type: DataTypes.STRING(50), allowNull: false },
    software_name: { type: DataTypes.STRING(150), allowNull: false },
    institute_name: { type: DataTypes.STRING(200), allowNull: false },
    terminal_name: { type: DataTypes.STRING(150), allowNull: false },
    expire_date: { type: DataTypes.DATEONLY, allowNull: true },
    hardware_details: { type: DataTypes.TEXT, allowNull: true },
    ...auditColumns
  },
  {
    tableName: "license_renew",
    timestamps: false
  }
);

License.belongsTo(Institute, { foreignKey: "institute_id", as: "institute" });
License.belongsTo(Terminal, { foreignKey: "terminal_id", as: "terminal" });
