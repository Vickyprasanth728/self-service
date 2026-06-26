/**
 * Align DB permission names with code (control-settings.* dot notation).
 * Usage: node src/scripts/migrate-control-settings-permission-names.js
 */
import dotenv from "dotenv";
import mysql from "mysql2/promise";
import path from "path";
import { fileURLToPath } from "url";
import { CONTROL_SETTINGS_RENAME_MAP, FEATURES } from "../common/constants/permissions.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
dotenv.config({ path: path.join(root, ".env") });

const renamePairs = Object.entries(CONTROL_SETTINGS_RENAME_MAP);

const main = async () => {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_DATABASE || "selfservice_live"
  });

  await connection.beginTransaction();

  try {
    for (const [oldName, newName] of renamePairs) {
      await connection.query("UPDATE fpermissions SET name = ? WHERE name = ?", [newName, oldName]);
      await connection.query("UPDATE bpermissions SET name = ? WHERE name = ?", [newName, oldName]);
    }

    const [[manage]] = await connection.query(
      "SELECT id FROM fpermissions WHERE name = ? LIMIT 1",
      [FEATURES.manage]
    );
    const [[defaultSettings]] = await connection.query(
      "SELECT id FROM fpermissions WHERE name = ? LIMIT 1",
      [FEATURES.defaultSettings]
    );

    if (defaultSettings?.id) {
      await connection.query(
        `UPDATE fpermissions SET parent_id = ?
         WHERE name IN (?, ?)`,
        [defaultSettings.id, FEATURES.businessSettings, FEATURES.sidebar]
      );
    }

    if (manage?.id) {
      await connection.query(
        `UPDATE fpermissions SET parent_id = ?
         WHERE name IN (?, ?, ?, ?)`,
        [
          manage.id,
          FEATURES.institutesidebarsettings,
          FEATURES.screenconfig,
          FEATURES.viewflowconfig,
          FEATURES.viewinstituteerrormap
        ]
      );
    }

    await connection.commit();
    console.log("Renamed", renamePairs.length, "control-settings permission pairs.");
    console.log("Reparented manage vs default-settings modules.");
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    await connection.end();
  }
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
