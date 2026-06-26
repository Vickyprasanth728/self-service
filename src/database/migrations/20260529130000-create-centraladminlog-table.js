"use strict";

import { tableExists } from "./helpers/migrationHelpers.js";

/** @type {import("sequelize-cli").Migration} */
export default {
  async up(queryInterface, Sequelize) {
    if (await tableExists(queryInterface, "centraladminlog")) {
      return;
    }

    await queryInterface.createTable("centraladminlog", {
      id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true },
      institute_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
        references: { model: "institute", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE"
      },
      terminal_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
        references: { model: "terminal", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE"
      },
      functionality: { type: Sequelize.STRING(50), allowNull: false },
      itemid: { type: Sequelize.STRING(150), allowNull: false },
      patronid: { type: Sequelize.STRING(150), allowNull: false, defaultValue: "" },
      title: { type: Sequelize.STRING(500), allowNull: false, defaultValue: "" },
      duedate: { type: Sequelize.STRING(50), allowNull: true },
      api_status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: "False" },
      remarks: { type: Sequelize.STRING(500), allowNull: true },
      system: { type: Sequelize.STRING(150), allowNull: false },
      branch: { type: Sequelize.STRING(255), allowNull: false },
      university: { type: Sequelize.STRING(150), allowNull: false },
      transaction_datetime: { type: Sequelize.STRING(30), allowNull: false },
      sync_status: {
        type: Sequelize.ENUM("success", "failed", "skipped"),
        allowNull: false,
        defaultValue: "failed"
      },
      sync_error: { type: Sequelize.TEXT, allowNull: true },
      request_payload: { type: Sequelize.JSON, allowNull: true },
      response_payload: { type: Sequelize.JSON, allowNull: true },
      createdat: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
      },
      lastmodifiedat: { type: Sequelize.DATE, allowNull: true },
      createdby: { type: Sequelize.BIGINT, allowNull: true },
      lastmodifiedby: { type: Sequelize.BIGINT, allowNull: true }
    });

    await queryInterface.addIndex("centraladminlog", ["institute_id"], {
      name: "idx_centraladminlog_institute_id"
    });
    await queryInterface.addIndex("centraladminlog", ["functionality"], {
      name: "idx_centraladminlog_functionality"
    });
    await queryInterface.addIndex("centraladminlog", ["itemid"], {
      name: "idx_centraladminlog_itemid"
    });
    await queryInterface.addIndex("centraladminlog", ["sync_status"], {
      name: "idx_centraladminlog_sync_status"
    });
    await queryInterface.addIndex("centraladminlog", ["createdat"], {
      name: "idx_centraladminlog_createdat"
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("centraladminlog");
  }
};
