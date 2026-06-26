"use strict";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface, Sequelize) {
    const { BIGINT, DATE, STRING, TEXT } = Sequelize;

    await queryInterface.createTable("jsonsettings", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      name: { type: STRING(255), allowNull: false, defaultValue: "" },
      value: { type: TEXT, allowNull: false },
      createdat: { type: DATE, allowNull: false, defaultValue: Sequelize.fn("NOW") },
      lastmodifiedat: { type: DATE, allowNull: true },
      createdby: { type: BIGINT, allowNull: true },
      lastmodifiedby: { type: BIGINT, allowNull: true }
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("jsonsettings");
  }
};
