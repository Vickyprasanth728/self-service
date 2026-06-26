/** @type {import('sequelize-cli').Migration} */
export default {
  async up() {
    // Disabled — Reports fpermission + Report bpermission link are in production seed.
  },

  async _legacyUpDisabled(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const now = new Date();
    const [existing] = await sequelize.query(
      "SELECT id FROM fpermissions WHERE name = 'Reports' LIMIT 1"
    );
    if (existing.length) {
      return;
    }

    await queryInterface.bulkInsert("fpermissions", [
      {
        name: "Reports",
        parent_id: null,
        status: true,
        createdat: now
      }
    ]);

    const [[feature]] = await sequelize.query(
      "SELECT id FROM fpermissions WHERE name = 'Reports' LIMIT 1"
    );
    const featureId = feature.id;

    const [bpermissions] = await sequelize.query(
      "SELECT id, name FROM bpermissions WHERE name IN ('VIEW', 'CREATE', 'UPDATE', 'DELETE')"
    );
    const bpermissionMap = Object.fromEntries(bpermissions.map((row) => [row.name, row.id]));

    await queryInterface.bulkInsert(
      "fbpermissions",
      ["VIEW", "CREATE", "UPDATE", "DELETE"]
        .filter((name) => bpermissionMap[name])
        .map((name) => ({
          fpermission_id: featureId,
          bpermission_id: bpermissionMap[name],
          createdat: now
        }))
    );

    const [roles] = await sequelize.query("SELECT id FROM role WHERE status = 1");
    await queryInterface.bulkInsert(
      "rolefpermissions",
      roles.map((role) => ({
        role_id: role.id,
        fpermissions_id: featureId,
        createdat: now
      }))
    );
  },

  async down(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const [features] = await sequelize.query(
      "SELECT id FROM fpermissions WHERE name = 'Reports' LIMIT 1"
    );
    if (!features.length) {
      return;
    }

    const featureId = features[0].id;
    await queryInterface.bulkDelete("rolefpermissions", { fpermissions_id: featureId });
    await queryInterface.bulkDelete("fbpermissions", { fpermission_id: featureId });
    await queryInterface.bulkDelete("fpermissions", { id: featureId });
  }
};
