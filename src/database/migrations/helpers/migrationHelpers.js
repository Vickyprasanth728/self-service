/**
 * Helpers for idempotent Sequelize migrations on partially-applied databases.
 */

export const listTables = async (queryInterface) => {
  const tables = await queryInterface.showAllTables();
  return tables.map((t) => (typeof t === "string" ? t : Object.values(t)[0]));
};

export const tableExists = async (queryInterface, tableName) => {
  const tables = await listTables(queryInterface);
  const normalized = String(tableName).toLowerCase();
  return tables.some((t) => String(t).toLowerCase() === normalized);
};

export const indexExists = async (queryInterface, tableName, indexName) => {
  const indexes = await queryInterface.showIndex(tableName);
  return indexes.some((index) => index.name === indexName);
};

export const columnExists = async (queryInterface, tableName, columnName) => {
  const description = await queryInterface.describeTable(tableName);
  return Object.prototype.hasOwnProperty.call(description, columnName);
};

export const addIndexIfMissing = async (queryInterface, tableName, fields, options) => {
  if (await indexExists(queryInterface, tableName, options.name)) {
    return false;
  }
  await queryInterface.addIndex(tableName, fields, options);
  return true;
};

export const removeIndexIfPresent = async (queryInterface, tableName, indexName) => {
  if (!(await indexExists(queryInterface, tableName, indexName))) {
    return false;
  }
  await queryInterface.removeIndex(tableName, indexName);
  return true;
};
