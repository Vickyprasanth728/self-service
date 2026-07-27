import { Sequelize } from "sequelize";
import { env } from "./env.js";
import { logger } from "./logger.js";
import { fileLog } from "../common/logging/selfserviceFileLog.js";

const buildSequelizeLogging = () => (msg) => {
  if (fileLog.isEnabled()) {
    void fileLog.writeGeneral(msg);
  }
  if (env.logLevel === "debug" || env.nodeEnv !== "production") {
    logger.debug(msg);
  }
};

const sequelizeOptions = (dbConfig) => ({
  host: dbConfig.host,
  port: dbConfig.port,
  dialect: "mysql",
  timezone: "+05:30",
  define: {
    underscored: true,
    freezeTableName: true,
    timestamps: false
  },
  pool: dbConfig.pool,
  logging: buildSequelizeLogging()
});

export const sequelize = new Sequelize(
  env.db.database,
  env.db.user,
  env.db.password,
  sequelizeOptions(env.db)
);

/** Secondary ICS DB (tagging / legacy data). Null when DB_*1 is not configured. */
export const sequelizeSecondary = env.db1.enabled
  ? new Sequelize(env.db1.database, env.db1.user, env.db1.password, sequelizeOptions(env.db1))
  : null;

export const connectDatabase = async () => {
  await sequelize.authenticate();
  logger.info("MySQL database connection established");

  if (sequelizeSecondary) {
    await sequelizeSecondary.authenticate();
    logger.info("Secondary MySQL database connection established", {
      database: env.db1.database,
      host: env.db1.host
    });
  }
};
