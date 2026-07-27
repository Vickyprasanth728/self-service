"use strict";

import { columnExists, tableExists } from "./helpers/migrationHelpers.js";

/**
 * Ensure timestamp columns on patron_faces / face_logs when those tables pre-existed.
 * Patrons use project audit columns (createdat/...) — see 20260727110000.
 */

async function addTimestampColumn(queryInterface, Sequelize, table, column, onUpdate = false) {
  if (!(await tableExists(queryInterface, table))) return;
  if (await columnExists(queryInterface, table, column)) return;

  await queryInterface.addColumn(table, column, {
    type: Sequelize.DATE,
    allowNull: false,
    defaultValue: Sequelize.literal(
      onUpdate ? "CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP" : "CURRENT_TIMESTAMP"
    )
  });
}

/** @type {import("sequelize-cli").Migration} */
export default {
  async up(queryInterface, Sequelize) {
    await addTimestampColumn(queryInterface, Sequelize, "patron_faces", "created_at");
    await addTimestampColumn(queryInterface, Sequelize, "face_logs", "created_at");
  },

  async down(queryInterface) {
    if (
      (await tableExists(queryInterface, "patron_faces")) &&
      (await columnExists(queryInterface, "patron_faces", "created_at"))
    ) {
      await queryInterface.removeColumn("patron_faces", "created_at");
    }
    if (
      (await tableExists(queryInterface, "face_logs")) &&
      (await columnExists(queryInterface, "face_logs", "created_at"))
    ) {
      await queryInterface.removeColumn("face_logs", "created_at");
    }
  }
};
