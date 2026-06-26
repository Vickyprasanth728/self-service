import dotenv from "dotenv";
import mysql from "mysql2/promise";

dotenv.config();

const conn = await mysql.createConnection({
  host: String(process.env.DB_HOST || "").replace(/'/g, ""),
  user: String(process.env.DB_USER || "").replace(/'/g, ""),
  password: String(process.env.DB_PASSWORD || "").replace(/'/g, ""),
  database: String(process.env.DB_DATABASE || "").replace(/'/g, ""),
  port: Number(process.env.DB_PORT || 3306)
});

const db = String(process.env.DB_DATABASE || "").replace(/'/g, "");
console.log("Database:", db);

const [migrations] = await conn.query("SELECT name FROM SequelizeMeta ORDER BY name");
console.log("\nApplied migrations:", migrations.length);
for (const row of migrations) {
  console.log(" ", row.name);
}

const [tables] = await conn.query("SHOW TABLES LIKE 'centraladminlog'");
console.log("\ncentraladminlog exists:", tables.length > 0);

const pending = [
  "20260522153000-seed-default-business-settings.js",
  "20260523120000-create-tagging-table.js",
  "20260524120000-add-tagging-type-column.js",
  "20260529130000-create-centraladminlog-table.js"
];
const applied = new Set(migrations.map((r) => r.name));
console.log("\nPending (sample):");
for (const name of pending) {
  if (!applied.has(name)) {
    console.log(" ", name);
  }
}

await conn.end();
