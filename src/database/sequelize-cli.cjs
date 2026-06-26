require("dotenv").config();

module.exports = {
  development: {
    username: (process.env.DB_USER || "").replace(/'/g, ""),
    password: (process.env.DB_PASSWORD || "").replace(/'/g, ""),
    database: (process.env.DB_DATABASE || "").replace(/'/g, ""),
    host: (process.env.DB_HOST || "").replace(/'/g, ""),
    port: Number(process.env.DB_PORT || 3306),
    dialect: "mysql"
  },
  test: {
    username: (process.env.DB_USER || "").replace(/'/g, ""),
    password: (process.env.DB_PASSWORD || "").replace(/'/g, ""),
    database: (process.env.DB_DATABASE || "").replace(/'/g, ""),
    host: (process.env.DB_HOST || "").replace(/'/g, ""),
    port: Number(process.env.DB_PORT || 3306),
    dialect: "mysql"
  },
  production: {
    username: (process.env.DB_USER || "").replace(/'/g, ""),
    password: (process.env.DB_PASSWORD || "").replace(/'/g, ""),
    database: (process.env.DB_DATABASE || "").replace(/'/g, ""),
    host: (process.env.DB_HOST || "").replace(/'/g, ""),
    port: Number(process.env.DB_PORT || 3306),
    dialect: "mysql"
  }
};
