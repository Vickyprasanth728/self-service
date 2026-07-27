import { DataTypes } from "sequelize";
import { sequelize } from "../config/database.js";

const auditColumns = {
  createdat: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
  lastmodifiedat: { type: DataTypes.DATE, allowNull: true },
  createdby: { type: DataTypes.BIGINT, allowNull: true },
  lastmodifiedby: { type: DataTypes.BIGINT, allowNull: true }
};

export const FinePayment = sequelize.define(
  "finepayment",
  {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    patronid: { type: DataTypes.STRING(150), allowNull: false },
    qr_code_id: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    requested_amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    allocated_items: { type: DataTypes.JSON, allowNull: false },
    status: {
      type: DataTypes.ENUM("PENDING", "SUCCESS", "FAILED"),
      allowNull: false,
      defaultValue: "PENDING"
    },
    koha_updated: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    razorpay_payment_id: { type: DataTypes.STRING(64), allowNull: true },
    institute_id: { type: DataTypes.BIGINT, allowNull: true },
    terminal_id: { type: DataTypes.BIGINT, allowNull: true },
    ...auditColumns
  },
  {
    tableName: "finepayment",
    createdAt: "createdat",
    updatedAt: "lastmodifiedat"
  }
);

export default FinePayment;
