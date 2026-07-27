import { DataTypes } from "sequelize";
import { sequelizeSecondary } from "../../../config/database.js";

/**
 * Tagging rows live on the secondary ICS database (DB_*1 / new_ics_db).
 * Models are only defined when that connection is configured.
 */
export const SecondaryInstitute = sequelizeSecondary
  ? sequelizeSecondary.define(
      "secondary_institute",
      {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        name: { type: DataTypes.STRING(200), allowNull: false }
      },
      { tableName: "institute" }
    )
  : null;

export const SecondaryTerminal = sequelizeSecondary
  ? sequelizeSecondary.define(
      "secondary_terminal",
      {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        institute_id: { type: DataTypes.BIGINT, allowNull: false },
        name: { type: DataTypes.STRING(150), allowNull: false }
      },
      { tableName: "terminal" }
    )
  : null;

export const SecondaryTagging = sequelizeSecondary
  ? sequelizeSecondary.define(
      "secondary_tagging",
      {
        id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
        institute_id: { type: DataTypes.BIGINT, allowNull: false },
        terminal_id: { type: DataTypes.BIGINT, allowNull: false },
        uid: { type: DataTypes.STRING(150), allowNull: false },
        tagnumber: { type: DataTypes.STRING(150), allowNull: false },
        type: {
          type: DataTypes.ENUM("card", "book"),
          allowNull: false,
          defaultValue: "card"
        }
      },
      { tableName: "tagging" }
    )
  : null;

if (SecondaryTagging && SecondaryInstitute && SecondaryTerminal) {
  SecondaryTagging.belongsTo(SecondaryInstitute, {
    foreignKey: "institute_id",
    as: "institute"
  });
  SecondaryTagging.belongsTo(SecondaryTerminal, {
    foreignKey: "terminal_id",
    as: "terminal"
  });
}
