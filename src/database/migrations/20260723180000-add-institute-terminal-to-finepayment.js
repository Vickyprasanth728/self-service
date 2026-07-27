"use strict";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface, Sequelize) {
    const table = await queryInterface.describeTable("finepayment");

    if (!table.institute_id) {
      await queryInterface.addColumn("finepayment", "institute_id", {
        type: Sequelize.BIGINT,
        allowNull: true
      });
    }

    if (!table.terminal_id) {
      await queryInterface.addColumn("finepayment", "terminal_id", {
        type: Sequelize.BIGINT,
        allowNull: true
      });
    }

    const [indexes] = await queryInterface.sequelize.query(
      `SHOW INDEX FROM finepayment WHERE Key_name = 'idx_finepayment_institute_terminal'`
    );
    if (!indexes.length) {
      await queryInterface.addIndex("finepayment", ["institute_id", "terminal_id"], {
        name: "idx_finepayment_institute_terminal"
      });
    }
  },

  async down(queryInterface) {
    const table = await queryInterface.describeTable("finepayment");

    const [indexes] = await queryInterface.sequelize.query(
      `SHOW INDEX FROM finepayment WHERE Key_name = 'idx_finepayment_institute_terminal'`
    );
    if (indexes.length) {
      await queryInterface.removeIndex("finepayment", "idx_finepayment_institute_terminal");
    }

    if (table.terminal_id) {
      await queryInterface.removeColumn("finepayment", "terminal_id");
    }

    if (table.institute_id) {
      await queryInterface.removeColumn("finepayment", "institute_id");
    }
  }
};
