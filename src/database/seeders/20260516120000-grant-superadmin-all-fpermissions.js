/** Grant every fpermission to Superadmin (matches legacy SQL CROSS JOIN). */
/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const [manage] = await sequelize.query(
      "SELECT id FROM fpermissions WHERE name = 'Manage' LIMIT 1"
    );
    if (manage.length) {
      return;
    }

    const now = new Date();
    const [roles] = await sequelize.query(
      "SELECT id FROM role WHERE name = 'Superadmin' AND status = 1 LIMIT 1"
    );
    if (!roles.length) {
      throw new Error("Superadmin role not found. Run core seed first.");
    }

    const roleId = roles[0].id;

    const [features] = await sequelize.query("SELECT id FROM fpermissions WHERE status = 1");
    const [existing] = await sequelize.query(
      "SELECT fpermissions_id FROM rolefpermissions WHERE role_id = :roleId",
      { replacements: { roleId } }
    );

    const existingIds = new Set(existing.map((row) => Number(row.fpermissions_id)));
    const rowsToInsert = features
      .filter((row) => !existingIds.has(Number(row.id)))
      .map((row) => ({
        role_id: roleId,
        fpermissions_id: Number(row.id),
        createdby: 1,
        createdat: now
      }));

    if (rowsToInsert.length) {
      await queryInterface.bulkInsert("rolefpermissions", rowsToInsert);
    }
  },

  async down() {
    // Handled by production permissions seeder down.
  }
};
