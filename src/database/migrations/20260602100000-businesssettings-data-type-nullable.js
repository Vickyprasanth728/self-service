/** @param {import('sequelize').QueryInterface} queryInterface */
export async function up(queryInterface) {
  const dialect = queryInterface.sequelize.getDialect();
  if (dialect === "mysql" || dialect === "mariadb") {
    await queryInterface.sequelize.query(`
      ALTER TABLE businesssettings
      MODIFY COLUMN data_type ENUM('string','number','boolean','json','options') NULL
    `);
  } else if (dialect === "postgres") {
    await queryInterface.sequelize.query(`
      ALTER TABLE businesssettings
      ALTER COLUMN data_type DROP NOT NULL
    `);
  }
}

/** @param {import('sequelize').QueryInterface} queryInterface */
export async function down(queryInterface) {
  const dialect = queryInterface.sequelize.getDialect();
  if (dialect === "mysql" || dialect === "mariadb") {
    await queryInterface.sequelize.query(`
      ALTER TABLE businesssettings
      MODIFY COLUMN data_type ENUM('string','number','boolean','json','options') NOT NULL
    `);
  } else if (dialect === "postgres") {
    await queryInterface.sequelize.query(`
      ALTER TABLE businesssettings
      ALTER COLUMN data_type SET NOT NULL
    `);
  }
}
