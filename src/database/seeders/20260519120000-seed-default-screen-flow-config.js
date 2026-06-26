import {
  DEFAULT_FLOW_CONFIG_JSON,
  DEFAULT_SCREEN_CONFIG_JSON,
  isPlaceholderFlowConfig,
  isPlaceholderScreenConfig
} from "../bootstrap/defaultConfigData.js";

const DEFAULT_INSTITUTE_ID = 1;
const DEFAULT_TERMINAL_NAME = "Default terminal";

const upsertConfig = async (sequelize, { table, instituteId, terminalId, jsonValue, isPlaceholder }) => {
  const [rows] = await sequelize.query(
    `SELECT id, value FROM ${table} WHERE institute_id = ? AND terminal_id = ? LIMIT 1`,
    { replacements: [instituteId, terminalId] }
  );

  const now = new Date();

  if (rows.length) {
    if (!isPlaceholder(rows[0].value)) {
      return { action: "skipped", id: rows[0].id };
    }
    await sequelize.query(
      `UPDATE ${table} SET value = ?, lastmodifiedat = ?, lastmodifiedby = 1 WHERE id = ?`,
      { replacements: [jsonValue, now, rows[0].id] }
    );
    return { action: "updated", id: rows[0].id };
  }

  await sequelize.query(
    `INSERT INTO ${table} (institute_id, terminal_id, value, createdat, lastmodifiedat, createdby, lastmodifiedby)
     VALUES (?, ?, ?, ?, ?, 1, 1)`,
    { replacements: [instituteId, terminalId, jsonValue, now, now] }
  );
  const [inserted] = await sequelize.query("SELECT LAST_INSERT_ID() AS id");
  return { action: "inserted", id: inserted[0]?.id };
};

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;

    const [terminals] = await sequelize.query(
      "SELECT id FROM terminal WHERE institute_id = ? AND name = ? LIMIT 1",
      { replacements: [DEFAULT_INSTITUTE_ID, DEFAULT_TERMINAL_NAME] }
    );

    if (!terminals.length) {
      console.log(
        `  seed-default-screen-flow-config: skipped — terminal "${DEFAULT_TERMINAL_NAME}" not found`
      );
      return;
    }

    const terminalId = terminals[0].id;

    await upsertConfig(sequelize, {
      table: "screenconfig",
      instituteId: DEFAULT_INSTITUTE_ID,
      terminalId,
      jsonValue: DEFAULT_SCREEN_CONFIG_JSON,
      isPlaceholder: isPlaceholderScreenConfig
    });

    await upsertConfig(sequelize, {
      table: "flowconfig",
      instituteId: DEFAULT_INSTITUTE_ID,
      terminalId,
      jsonValue: DEFAULT_FLOW_CONFIG_JSON,
      isPlaceholder: isPlaceholderFlowConfig
    });
  },

  async down(queryInterface) {
    const sequelize = queryInterface.sequelize;

    const [terminals] = await sequelize.query(
      "SELECT id FROM terminal WHERE institute_id = ? AND name = ? LIMIT 1",
      { replacements: [DEFAULT_INSTITUTE_ID, DEFAULT_TERMINAL_NAME] }
    );

    if (!terminals.length) {
      return;
    }

    const terminalId = terminals[0].id;

    await sequelize.query(
      "DELETE FROM screenconfig WHERE institute_id = ? AND terminal_id = ?",
      { replacements: [DEFAULT_INSTITUTE_ID, terminalId] }
    );
    await sequelize.query(
      "DELETE FROM flowconfig WHERE institute_id = ? AND terminal_id = ?",
      { replacements: [DEFAULT_INSTITUTE_ID, terminalId] }
    );
  }
};
