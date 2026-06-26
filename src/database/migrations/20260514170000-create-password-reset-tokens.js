"use strict";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("passwordresettokens", {
      id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true },
      users_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: "users", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      token_hash: { type: Sequelize.STRING(128), allowNull: false, unique: true },
      expiresat: { type: Sequelize.DATE, allowNull: false },
      isused: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      usedat: { type: Sequelize.DATE, allowNull: true },
      createdat: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP") },
      lastmodifiedat: { type: Sequelize.DATE, allowNull: true },
      createdby: { type: Sequelize.BIGINT, allowNull: true },
      lastmodifiedby: { type: Sequelize.BIGINT, allowNull: true }
    });

    await queryInterface.addIndex("passwordresettokens", ["users_id"], {
      name: "idx_passwordresettokens_users_id"
    });
    await queryInterface.addIndex("passwordresettokens", ["expiresat"], {
      name: "idx_passwordresettokens_expiresat"
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("passwordresettokens");
  }
};
