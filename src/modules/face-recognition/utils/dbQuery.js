import { QueryTypes } from "sequelize";
import { sequelize } from "../../../config/database.js";

/**
 * mysql2-style query(sql, params) adapter over the project's Sequelize connection.
 * SELECT → rows array; INSERT/UPDATE/DELETE → ResultSetHeader-like object.
 */
export async function faceDbQuery(sql, params = []) {
  const trimmed = String(sql || "").trim().toUpperCase();
  const isSelect = trimmed.startsWith("SELECT") || trimmed.startsWith("WITH");

  if (isSelect) {
    return sequelize.query(sql, {
      replacements: params,
      type: QueryTypes.SELECT
    });
  }

  const [result] = await sequelize.query(sql, {
    replacements: params
  });

  if (result && typeof result === "object" && !Array.isArray(result)) {
    return result;
  }

  return {
    insertId: result?.insertId ?? 0,
    affectedRows: result?.affectedRows ?? 0,
    ...(result && typeof result === "object" ? result : {})
  };
}
