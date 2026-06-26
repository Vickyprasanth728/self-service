/** @param {import('sequelize').QueryInterface} queryInterface */
export async function up(queryInterface) {
  const dialect = queryInterface.sequelize.getDialect();
  if (dialect === "mysql" || dialect === "mariadb") {
    await queryInterface.sequelize.query(`
      ALTER TABLE businesssettings
      MODIFY COLUMN data_type ENUM('string','number','boolean','json','options') NOT NULL
    `);
  }
}

/** @param {import('sequelize').QueryInterface} queryInterface */
export async function down(queryInterface) {
  const dialect = queryInterface.sequelize.getDialect();
  if (dialect === "mysql" || dialect === "mariadb") {
    await queryInterface.sequelize.query(`
      UPDATE businesssettings SET data_type = 'string' WHERE data_type = 'options'
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE businesssettings
      MODIFY COLUMN data_type ENUM('string','number','boolean','json') NOT NULL
    `);
  }
}
