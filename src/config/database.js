import { Sequelize } from "sequelize";
import { env } from "./env.js";
import { logger } from "./logger.js";
import { fileLog } from "../common/logging/selfserviceFileLog.js";

export const sequelize = new Sequelize(env.db.database, env.db.user, env.db.password, {
  host: env.db.host,
  port: env.db.port,
  dialect: "mysql",
  timezone: "+05:30",
  define: {
    underscored: true,
    freezeTableName: true,
    timestamps: false
  },
  pool: env.db.pool,
  logging: (msg) => {
    if (fileLog.isEnabled()) {
      void fileLog.writeGeneral(msg);
    }
    if (env.logLevel === "debug" || env.nodeEnv !== "production") {
      logger.debug(msg);
    }
  }
});

export const connectDatabase = async () => {
  await sequelize.authenticate();
  logger.info("MySQL database connection established");
};
