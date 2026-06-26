import cors from "cors";
import helmet from "helmet";
import hpp from "hpp";
import xss from "xss-clean";
import morgan from "morgan";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";

const stream = {
  write: (message) => {
    logger.http(message.trim());
  }
};

export const applySecurityMiddleware = (app) => {
  app.use(helmet());
  app.use(hpp());
  app.use(xss());
  app.use(
    cors({
      origin: env.corsOrigins.includes("*") ? true : env.corsOrigins,
      credentials: true
    })
  );
  app.use(morgan("combined", { stream }));
};
