"use strict";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface, Sequelize) {
    const definition = await queryInterface.describeTable("users");

    if (!definition.email || !definition.mobileno) {
      return;
    }

    await queryInterface.sequelize.query(`
      UPDATE users
      SET email = CONCAT('legacy-', id, '@invalid.local')
      WHERE email IS NULL OR TRIM(email) = ''
    `);

    await queryInterface.sequelize.query(`
      UPDATE users
      SET mobileno = LPAD(id, 10, '0')
      WHERE mobileno IS NULL OR TRIM(mobileno) = ''
    `);

    await queryInterface.changeColumn("users", "email", {
      type: Sequelize.STRING(255),
      allowNull: false
    });

    await queryInterface.changeColumn("users", "mobileno", {
      type: Sequelize.STRING(15),
      allowNull: false
    });

    const indexes = await queryInterface.showIndex("users");
    const indexNames = new Set(indexes.map((index) => index.name));

    if (!indexNames.has("uk_users_email")) {
      await queryInterface.addIndex("users", ["email"], {
        unique: true,
        name: "uk_users_email"
      });
    }

    if (!indexNames.has("uk_users_mobileno")) {
      await queryInterface.addIndex("users", ["mobileno"], {
        unique: true,
        name: "uk_users_mobileno"
      });
    }
  },

  async down(queryInterface, Sequelize) {
    const indexes = await queryInterface.showIndex("users");
    const indexNames = new Set(indexes.map((index) => index.name));

    if (indexNames.has("uk_users_mobileno")) {
      await queryInterface.removeIndex("users", "uk_users_mobileno");
    }

    if (indexNames.has("uk_users_email")) {
      await queryInterface.removeIndex("users", "uk_users_email");
    }

    const definition = await queryInterface.describeTable("users");

    if (definition.mobileno) {
      await queryInterface.changeColumn("users", "mobileno", {
        type: Sequelize.STRING(15),
        allowNull: true
      });
    }

    if (definition.email) {
      await queryInterface.changeColumn("users", "email", {
        type: Sequelize.STRING(255),
        allowNull: true
      });
    }
  }
};
