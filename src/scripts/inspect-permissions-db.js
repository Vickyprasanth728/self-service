import dotenv from "dotenv";
import mysql from "mysql2/promise";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
dotenv.config({ path: path.join(root, ".env") });

const c = await mysql.createConnection({
  host: process.env.DB_HOST || "localhost",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_DATABASE || "selfservice_live"
});

const [fp] = await c.query("SELECT id, name, parent_id FROM fpermissions ORDER BY id");
const [bp] = await c.query("SELECT id, name FROM bpermissions ORDER BY id");
const [[csRow]] = await c.query(
  "SELECT id FROM fpermissions WHERE name = 'Control Settings' LIMIT 1"
);
const csId = csRow?.id;
let csChildren = [];
if (csId) {
  const [rows] = await c.query(
    "SELECT id, name, parent_id FROM fpermissions WHERE parent_id = ? OR id = ? ORDER BY id",
    [csId, csId]
  );
  csChildren = rows;
}

const [overlap] = await c.query(
  `SELECT id, name, parent_id FROM fpermissions
   WHERE name IN ('Business Settings','Sidebar','Viewbusinesssettings','Viewsidebar')
      OR name LIKE 'control-settings%' OR name LIKE 'Viewcontrol%'`
);
console.log(JSON.stringify({ totalFp: fp.length, totalBp: bp.length, csId, csChildren, controlBp: bp.filter((r) => String(r.name).includes("control")), overlap }, null, 2));
await c.end();
