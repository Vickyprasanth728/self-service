import app from "./app.js";
import { env } from "./config/env.js";
import { connectDatabase } from "./config/database.js";
import { logger } from "./config/logger.js";
import { fileLog } from "./common/logging/selfserviceFileLog.js";
import { registerProductionLogging } from "./common/logging/registerProductionLogging.js";
import { bootstrapLmsHandlers } from "./modules/lms/bootstrap.js";
import { preloadModels } from "./modules/face-recognition/index.js";
import { verifyLicense } from "../license/License_Module/index.js";
import chalk from "chalk";

let licenseStatus = {
  valid: true,
  error: null
};

let httpServer;

// try {
//   const result = await verifyLicense("SELFSERVICE");

//   if (!result.valid) {
//     console.log("License Verification Failed :", result);
//     console.error(chalk.yellow(`License Error [${result.code}]: ${result.error}`));
//     result.resolution && console.error(chalk.green("Fix:", result.resolution));

//     licenseStatus.valid = false;
//     licenseStatus.error = result;
//   } else {
//     console.log("License Verified!!");
//   }

// } catch (err) {
//   console.error("License check crashed:", err);
//   licenseStatus.valid = false;
//   licenseStatus.error = err;
// }

app.use((req, res, next) => {
  if (!licenseStatus.valid) {
    return res.status(403).json({
      status: false,
      message: "Invalid license!!!",
      details: licenseStatus.error
    });
  }
  next();
});

if (licenseStatus.valid) {
  await connectDatabase();
}

const start = async () => {
  try {
    await connectDatabase();
    bootstrapLmsHandlers();

    registerProductionLogging({ getHttpServer: () => httpServer });

    httpServer = app.listen(env.port, () => {
      void fileLog.writeStartup(env.port);
      logger.info(`Self Service backend listening on port ${env.port}`, {
        nodeEnv: env.nodeEnv,
        logDir: env.logging.dir
      });
    });

    preloadModels().catch((err) => {
      logger.warn("Face model preload failed", { error: err?.message || String(err) });
    });
  } catch (error) {
    logger.error("Server bootstrap failed", { error: error.message, stack: error.stack });
    process.exit(1);
  }
};

void start();
