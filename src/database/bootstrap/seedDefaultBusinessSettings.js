import { FIXED_BUSINESS_SETTINGS_INSERT_BATCHES } from "./data/defaultLmsBusinessSettings.js";

/** Highest fixed id in default LMS + NCIP + EGRANTALAYA business settings seed data. */
export const DEFAULT_BUSINESS_SETTINGS_ID_MAX = 57;

/**
 * Idempotent insert of default businesssettings rows (ids 1–57).
 * Used by migrations and platform bootstrap on fresh databases.
 *
 * @param {import("sequelize").QueryInterface} queryInterface
 * @param {{ userId?: number, transaction?: import("sequelize").Transaction }} [options]
 * @returns {Promise<string[]>} Names of rows inserted in this run
 */
export async function seedDefaultBusinessSettings(queryInterface, options = {}) {
  const userId = options.userId ?? 1;
  const transaction = options.transaction;
  const sequelize = queryInterface.sequelize;
  const now = new Date();
  const inserted = [];

  const withAudit = (row) => ({
    ...row,
    status: true,
    createdat: now,
    lastmodifiedat: now,
    createdby: userId,
    lastmodifiedby: userId
  });

  for (const batch of FIXED_BUSINESS_SETTINGS_INSERT_BATCHES) {
    const toInsert = [];

    for (const row of batch) {
      const [existingById] = await sequelize.query(
        "SELECT id FROM businesssettings WHERE id = :id LIMIT 1",
        { replacements: { id: row.id }, transaction }
      );
      if (existingById.length) {
        continue;
      }

      const [existingByName] = await sequelize.query(
        "SELECT id FROM businesssettings WHERE name = :name AND parent_id <=> :parent_id LIMIT 1",
        {
          replacements: { name: row.name, parent_id: row.parent_id ?? null },
          transaction
        }
      );
      if (existingByName.length) {
        continue;
      }

      toInsert.push(withAudit(row));
    }

    if (toInsert.length) {
      await queryInterface.bulkInsert("businesssettings", toInsert, { transaction });
      inserted.push(...toInsert.map((r) => r.name));
    }
  }

  return inserted;
}
