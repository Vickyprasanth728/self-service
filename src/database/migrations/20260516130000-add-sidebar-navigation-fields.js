/**
 * Align sidebar table with Sequelize model and ics_live2 production schema.
 * Legacy sidebar seeders require navigationtype, flow, route, value.
 */
/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface, Sequelize) {
    const definition = await queryInterface.describeTable("sidebar");

    if (!definition.navigationtype) {
      await queryInterface.addColumn("sidebar", "navigationtype", {
        type: Sequelize.STRING(255),
        allowNull: true
      });
    }

    if (!definition.flow) {
      await queryInterface.addColumn("sidebar", "flow", {
        type: Sequelize.STRING(255),
        allowNull: true
      });
    }

    if (!definition.route) {
      await queryInterface.addColumn("sidebar", "route", {
        type: Sequelize.STRING(255),
        allowNull: true
      });
    }

    if (!definition.value) {
      await queryInterface.addColumn("sidebar", "value", {
        type: Sequelize.STRING(255),
        allowNull: true
      });
    }
  },

  async down(queryInterface) {
    const definition = await queryInterface.describeTable("sidebar");

    if (definition.value) {
      await queryInterface.removeColumn("sidebar", "value");
    }
    if (definition.route) {
      await queryInterface.removeColumn("sidebar", "route");
    }
    if (definition.flow) {
      await queryInterface.removeColumn("sidebar", "flow");
    }
    if (definition.navigationtype) {
      await queryInterface.removeColumn("sidebar", "navigationtype");
    }
  }
};
