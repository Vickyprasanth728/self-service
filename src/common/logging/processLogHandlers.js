import { logger } from "../../config/logger.js";
import { fileLog } from "./selfserviceFileLog.js";

let registered = false;

export const registerProcessLogHandlers = (getHttpServer) => {
  if (registered) {
    return;
  }
  registered = true;

  const shutdown = async (signal) => {
    logger.warn("Process shutdown signal received", { signal });
    await fileLog.writeShutdown(signal);

    const server = getHttpServer?.();
    if (server) {
      server.close(() => {
        logger.info("HTTP server closed");
        process.exit(0);
      });
      setTimeout(() => process.exit(1), 10_000).unref();
      return;
    }

    process.exit(0);
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));

  process.on("uncaughtException", (error) => {
    logger.error("Uncaught exception", { error: error.message, stack: error.stack });
    void fileLog.writeError(`Uncaught exception: ${error.message}`, { stack: error.stack });
    process.exit(1);
  });

  process.on("unhandledRejection", (reason) => {
    const message = reason instanceof Error ? reason.message : String(reason);
    const stack = reason instanceof Error ? reason.stack : undefined;
    logger.error("Unhandled promise rejection", { message, stack });
    void fileLog.writeError(`Unhandled promise rejection: ${message}`, { stack });
  });
};
