"use strict";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("finepayment", {
      id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true },
      patronid: { type: Sequelize.STRING(150), allowNull: false },
      qr_code_id: { type: Sequelize.STRING(64), allowNull: false, unique: true },
      requested_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      allocated_items: { type: Sequelize.JSON, allowNull: false },
      status: {
        type: Sequelize.ENUM("PENDING", "SUCCESS", "FAILED"),
        allowNull: false,
        defaultValue: "PENDING"
      },
      koha_updated: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      razorpay_payment_id: { type: Sequelize.STRING(64), allowNull: true },
      createdat: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
      },
      lastmodifiedat: { type: Sequelize.DATE, allowNull: true },
      createdby: { type: Sequelize.BIGINT, allowNull: true },
      lastmodifiedby: { type: Sequelize.BIGINT, allowNull: true }
    });

    await queryInterface.addIndex("finepayment", ["patronid"], {
      name: "idx_finepayment_patronid"
    });
    await queryInterface.addIndex("finepayment", ["status"], {
      name: "idx_finepayment_status"
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("finepayment");
  }
};
