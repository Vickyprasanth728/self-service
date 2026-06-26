import winston from "winston";
import { env } from "./env.js";
import { WinstonMonthlyFileTransport } from "../common/logging/winstonFileTransport.js";

const { combine, timestamp, errors, json, colorize, printf } = winston.format;

const consoleFormat = printf(({ level, message, timestamp: ts, stack }) => {
  if (stack) {
    return `${ts} ${level}: ${stack}`;
  }
  return `${ts} ${level}: ${message}`;
});

const isProd = env.nodeEnv === "production";

const transports = [
  new winston.transports.Console({
    format: isProd
      ? combine(timestamp(), errors({ stack: true }), json())
      : combine(colorize(), timestamp(), errors({ stack: true }), consoleFormat)
  })
];

if (env.logging.filesEnabled) {
  transports.push(
    new WinstonMonthlyFileTransport({
      level: "info",
      format: combine(timestamp(), errors({ stack: true }))
    })
  );
}

export const logger = winston.createLogger({
  level: env.logLevel,
  format: combine(timestamp(), errors({ stack: true }), json()),
  defaultMeta: { service: "selfservice-backend" },
  transports
});
