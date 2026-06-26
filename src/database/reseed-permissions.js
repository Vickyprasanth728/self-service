/**
 * Wipe RBAC tables and re-run production permission seed (ids from 1).
 * Usage: npm run db:reseed:permissions
 */
import { execSync } from "child_process";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import mysql from "mysql2/promise";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(rootDir, ".env") });

const env = (key, fallback = "") => String(process.env[key] ?? fallback).replace(/'/g, "").trim();

const main = async () => {
  const connection = await mysql.createConnection({
    host: env("DB_HOST", "localhost"),
    port: Number(env("DB_PORT", "3306")),
    user: env("DB_USER", "root"),
    password: env("DB_PASSWORD"),
    database: env("DB_DATABASE", "selfservice_live")
  });

  console.log("Wiping permission tables...");
  await connection.query("DELETE FROM rolefpermissions");
  await connection.query("DELETE FROM fbpermissions");
  await connection.query("DELETE FROM sidebar");
  await connection.query("DELETE FROM fpermissions");
  await connection.query("DELETE FROM bpermissions");
  await connection.query("ALTER TABLE bpermissions AUTO_INCREMENT = 1");
  await connection.query("ALTER TABLE fpermissions AUTO_INCREMENT = 1");
  await connection.query("ALTER TABLE sidebar AUTO_INCREMENT = 1");
  await connection.end();

  execSync(
    "npx sequelize-cli db:seed --seed 20260516140000-seed-production-permissions.js --config src/database/sequelize-cli.cjs --seeders-path src/database/seeders",
    { cwd: rootDir, stdio: "inherit", env: process.env }
  );

  execSync("npm run db:repair:permissions", { cwd: rootDir, stdio: "inherit", env: process.env });
  console.log("Permission reseed complete (Manage=1, Viewuser bperm=1).");
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
