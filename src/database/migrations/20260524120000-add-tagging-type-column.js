"use strict";

import {
  addIndexIfMissing,
  columnExists,
  indexExists,
  removeIndexIfPresent,
  tableExists
} from "./helpers/migrationHelpers.js";

/** @type {import("sequelize-cli").Migration} */
export default {
  async up(queryInterface, Sequelize) {
    if (!(await tableExists(queryInterface, "tagging"))) {
      return;
    }

    if (!(await columnExists(queryInterface, "tagging", "type"))) {
      await queryInterface.addColumn("tagging", "type", {
        type: Sequelize.ENUM("card", "book"),
        allowNull: false,
        defaultValue: "card"
      });
    }

    if (await indexExists(queryInterface, "tagging", "uk_tagging_institute_uid")) {
      await removeIndexIfPresent(queryInterface, "tagging", "uk_tagging_institute_uid");
    }

    await addIndexIfMissing(queryInterface, "tagging", ["institute_id", "uid", "type"], {
      unique: true,
      name: "uk_tagging_institute_uid_type"
    });
    await addIndexIfMissing(queryInterface, "tagging", ["type"], {
      name: "idx_tagging_type"
    });
  },

  async down(queryInterface) {
    await removeIndexIfPresent(queryInterface, "tagging", "idx_tagging_type");
    await removeIndexIfPresent(queryInterface, "tagging", "uk_tagging_institute_uid_type");
    await addIndexIfMissing(queryInterface, "tagging", ["institute_id", "uid"], {
      unique: true,
      name: "uk_tagging_institute_uid"
    });
    if (await columnExists(queryInterface, "tagging", "type")) {
      await queryInterface.removeColumn("tagging", "type");
    }
  }
};
