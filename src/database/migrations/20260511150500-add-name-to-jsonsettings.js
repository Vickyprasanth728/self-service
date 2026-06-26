"use strict";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface, Sequelize) {
    const definition = await queryInterface.describeTable("jsonsettings");

    if (!definition.name) {
      await queryInterface.addColumn("jsonsettings", "name", {
        type: Sequelize.STRING(255),
        allowNull: false,
        defaultValue: ""
      });
    }
  },

  async down(queryInterface) {
    const definition = await queryInterface.describeTable("jsonsettings");

    if (definition.name) {
      await queryInterface.removeColumn("jsonsettings", "name");
    }
  }
};
