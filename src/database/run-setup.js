/**
 * Self Service database bootstrap — creates DB (if needed), runs migrations + all seeders.
 *
 * Usage:
 *   npm run db:setup
 *   npm run db:reset     (drop migration history + re-run everything)
 *
 * Requires .env: DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_DATABASE
 */
import { execSync } from "child_process";
import mysql from "mysql2/promise";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import {
  DEFAULT_SUPERADMIN_PASSWORD,
  DEFAULT_SUPERADMIN_USERNAME
} from "./constants/defaultCredentials.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(rootDir, ".env") });

const env = (key, fallback = "") => String(process.env[key] ?? fallback).replace(/'/g, "").trim();

const DB_HOST = env("DB_HOST", "localhost");
const DB_PORT = Number(env("DB_PORT", "3306"));
const DB_USER = env("DB_USER", "root");
const DB_PASSWORD = env("DB_PASSWORD");
const DB_DATABASE = env("DB_DATABASE", "selfservice_live");

const run = (command, label) => {
  console.log(`\n▶ ${label}`);
  console.log(`  ${command}`);
  execSync(command, { cwd: rootDir, stdio: "inherit", env: process.env });
};

const verifySidebarSchema = async () => {
  const connection = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    database: DB_DATABASE
  });

  const [columns] = await connection.query("SHOW COLUMNS FROM sidebar");
  const names = new Set(columns.map((row) => row.Field));
  const required = ["navigationtype", "flow", "route", "value"];
  const missing = required.filter((name) => !names.has(name));

  await connection.end();

  if (missing.length) {
    throw new Error(
      `sidebar table is missing columns: ${missing.join(", ")}. Run: npm run db:migrate`
    );
  }
};

const createDatabaseIfNeeded = async () => {
  console.log("\n▶ Ensure database exists");
  const connection = await mysql.createConnection({
    host: DB_HOST,
    port: DB_PORT,
    user: DB_USER,
    password: DB_PASSWORD,
    multipleStatements: true
  });

  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_DATABASE}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await connection.end();
  console.log(`  Database ready: ${DB_DATABASE}`);
};

const printSummary = () => {
  console.log("\n══════════════════════════════════════════════════════════");
  console.log("  Self Service database setup complete");
  console.log("══════════════════════════════════════════════════════════");
  console.log("\n  Seeded (in order):");
  console.log("    1. Core — Superadmin role, Default institute, superadmin user, usersinstitutemap");
  console.log("    2. Production RBAC — bpermissions & fpermissions from id 1 (sequential)");
  console.log("       fbpermissions by name match, sidebar, Superadmin grants");
  console.log("    3. Standard reports (Issue, Return, Renew, Overdue)");
  console.log("    4. Platform defaults — businesssettings 1–46 (Settings/SIP/NCIP), default terminal via CRUD");
  console.log("    5. JSON settings — screenconfig & flowconfig rows in jsonsettings");
  console.log("    6. Screen/flow config — full kiosk JSON for default terminal (institute 1)");
  console.log("\n  Note: No CREATE/VIEW/UPDATE/DELETE or MASTER_CONFIGURATION seeds.");
  console.log("\n  Default login:");
  console.log(`    username: ${DEFAULT_SUPERADMIN_USERNAME}`);
  console.log(`    password: ${DEFAULT_SUPERADMIN_PASSWORD}`);
  console.log("\n  API: POST /api/v1/auth/login");
  console.log("══════════════════════════════════════════════════════════\n");
};

const main = async () => {
  const reset = process.argv.includes("--reset");

  if (!DB_DATABASE) {
    console.error("DB_DATABASE is not set in .env");
    process.exit(1);
  }

  console.log("Self Service Database Setup");
  console.log(`  Host: ${DB_HOST}:${DB_PORT}`);
  console.log(`  Database: ${DB_DATABASE}`);
  console.log(`  User: ${DB_USER}`);

  await createDatabaseIfNeeded();

  if (reset) {
    try {
      run("npm run db:seed:undo", "Undo all seeders");
    } catch {
      console.log("  (seed undo skipped — no prior seeds)");
    }
    try {
      run("npm run db:migrate:undo:all", "Undo all migrations");
    } catch {
      console.log("  (migrate undo skipped — empty schema)");
    }
  }

  run("npm run db:migrate", "Run migrations (create tables)");

  await verifySidebarSchema();

  run("npm run db:seed", "Run all seeders (roles, permissions, sidebar, user, reports, platform defaults)");
  run("npm run db:repair:permissions", "Sync permission table AUTO_INCREMENT");

  printSummary();
};

main().catch((error) => {
  console.error("\nSetup failed:", error.message);
  process.exit(1);
});
