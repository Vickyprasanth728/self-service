/**
 * Run platform bootstrap standalone (also invoked from db:setup and seeder).
 * Usage: node src/database/bootstrap/run-platform-bootstrap.js
 */
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { connectDatabase } from "../../config/database.js";
import { runPlatformBootstrap } from "./platformDefaults.js";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
dotenv.config({ path: path.join(rootDir, ".env") });

const main = async () => {
  await connectDatabase();
  const result = await runPlatformBootstrap();
  console.log("\nPlatform bootstrap complete:", result);
};

main().catch((error) => {
  console.error("\nPlatform bootstrap failed:", error.message);
  process.exit(1);
});
