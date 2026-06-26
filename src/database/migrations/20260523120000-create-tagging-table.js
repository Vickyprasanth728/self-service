"use strict";

import {
  addIndexIfMissing,
  tableExists
} from "./helpers/migrationHelpers.js";

/** @type {import("sequelize-cli").Migration} */
export default {
  async up(queryInterface, Sequelize) {
    if (!(await tableExists(queryInterface, "tagging"))) {
      await queryInterface.createTable("tagging", {
        id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true },
        institute_id: {
          type: Sequelize.BIGINT,
          allowNull: false,
          references: { model: "institute", key: "id" },
          onDelete: "CASCADE",
          onUpdate: "CASCADE"
        },
        terminal_id: {
          type: Sequelize.BIGINT,
          allowNull: false,
          references: { model: "terminal", key: "id" },
          onDelete: "CASCADE",
          onUpdate: "CASCADE"
        },
        uid: { type: Sequelize.STRING(150), allowNull: false },
        tagnumber: { type: Sequelize.STRING(150), allowNull: false },
        createdat: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
        },
        lastmodifiedat: { type: Sequelize.DATE, allowNull: true },
        createdby: { type: Sequelize.BIGINT, allowNull: true },
        lastmodifiedby: { type: Sequelize.BIGINT, allowNull: true }
      });
    }

    await addIndexIfMissing(queryInterface, "tagging", ["institute_id", "uid"], {
      unique: true,
      name: "uk_tagging_institute_uid"
    });
    await addIndexIfMissing(queryInterface, "tagging", ["institute_id"], {
      name: "idx_tagging_institute_id"
    });
    await addIndexIfMissing(queryInterface, "tagging", ["terminal_id"], {
      name: "idx_tagging_terminal_id"
    });
    await addIndexIfMissing(queryInterface, "tagging", ["createdat"], {
      name: "idx_tagging_createdat"
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("tagging");
  }
};
