"use strict";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface, Sequelize) {
    const definition = await queryInterface.describeTable("users");

    if (!definition.email) {
      await queryInterface.addColumn("users", "email", {
        type: Sequelize.STRING(255),
        allowNull: true
      });
    }

    if (!definition.mobileno) {
      await queryInterface.addColumn("users", "mobileno", {
        type: Sequelize.STRING(15),
        allowNull: true
      });
    }

    if (!definition.image) {
      await queryInterface.addColumn("users", "image", {
        type: Sequelize.TEXT,
        allowNull: true
      });
    }
  },

  async down(queryInterface) {
    const definition = await queryInterface.describeTable("users");

    if (definition.image) {
      await queryInterface.removeColumn("users", "image");
    }

    if (definition.mobileno) {
      await queryInterface.removeColumn("users", "mobileno");
    }

    if (definition.email) {
      await queryInterface.removeColumn("users", "email");
    }
  }
};
