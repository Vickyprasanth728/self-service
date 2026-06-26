import { verifyLicense } from "./index.js";
import crypto from "crypto";

// const key = crypto.randomBytes(32).toString("hex");
// console.log("Generated Key:", key);

async function run() {
  const isValid = await verifyLicense("SELFSERVICE");
  console.log("License Valid:", isValid);
}

run();