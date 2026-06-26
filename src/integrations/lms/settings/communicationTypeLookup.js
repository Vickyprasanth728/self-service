import { QueryTypes } from "sequelize";
import { sequelize } from "../../../config/database.js";
import { BusinessSetting } from "../../../models/index.js";
import { COMMUNICATION_TYPE_KEY } from "./lmsSettingKeys.js";

/**
 * Read-only: finds businesssettings row for communicationType (no insert).
 */
export const findCommunicationTypeSettingRow = async () => {
  const rows = await sequelize.query(
    `SELECT id, name, value, options, data_type, status
     FROM businesssettings
     WHERE LOWER(TRIM(name)) = LOWER(TRIM(:name))
     LIMIT 1`,
    {
      replacements: { name: COMMUNICATION_TYPE_KEY },
      type: QueryTypes.SELECT
    }
  );

  const row = rows[0];
  if (!row) {
    return null;
  }

  const isActive = row.status === true || row.status === 1 || row.status === "1";
  return isActive ? row : null;
};

export const findCommunicationTypeSettingOrm = async () => {
  try {
    return await BusinessSetting.findOne({
      where: { name: COMMUNICATION_TYPE_KEY, status: true },
      attributes: ["id", "name", "value", "options", "data_type"]
    });
  } catch {
    return null;
  }
};

export const resolveCommunicationTypeSettingId = async () => {
  const row = await findCommunicationTypeSettingRow();
  if (row?.id) {
    return Number(row.id);
  }
  const ormRow = await findCommunicationTypeSettingOrm();
  return ormRow ? Number(ormRow.id) : null;
};
