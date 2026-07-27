import { DEFAULT_EGRANTALAYA_SETTINGS } from "../bootstrap/data/defaultEgrantalayaSettings.js";

/** @param {import('sequelize').QueryInterface} queryInterface */
export async function up(queryInterface) {
  const sequelize = queryInterface.sequelize;
  const now = new Date();

  for (const row of DEFAULT_EGRANTALAYA_SETTINGS) {
    const [existingById] = await sequelize.query(
      `SELECT id FROM businesssettings WHERE id = :id LIMIT 1`,
      { replacements: { id: row.id } }
    );
    if (existingById.length) {
      continue;
    }

    const [existingByName] = await sequelize.query(
      `SELECT id FROM businesssettings WHERE name = :name AND parent_id <=> :parent_id LIMIT 1`,
      { replacements: { name: row.name, parent_id: row.parent_id ?? null } }
    );
    if (existingByName.length) {
      continue;
    }

    await queryInterface.bulkInsert("businesssettings", [
      {
        ...row,
        status: true,
        createdat: now,
        lastmodifiedat: now,
        createdby: 1,
        lastmodifiedby: 1
      }
    ]);
  }

  const leafNames = DEFAULT_EGRANTALAYA_SETTINGS.filter((row) => row.name !== "EGRANTALAYA").map(
    (row) => row.name
  );

  const [terminals] = await sequelize.query(`SELECT id, institute_id FROM terminal WHERE status = 1`);
  const [settings] = await sequelize.query(
    `SELECT id, name, value FROM businesssettings WHERE name IN (:names)`,
    { replacements: { names: leafNames } }
  );

  for (const terminal of terminals) {
    for (const setting of settings) {
      const [mapping] = await sequelize.query(
        `SELECT id FROM businessinstitute
         WHERE business_id = :businessId AND institute_id = :instituteId AND terminal_id = :terminalId
         LIMIT 1`,
        {
          replacements: {
            businessId: setting.id,
            instituteId: terminal.institute_id,
            terminalId: terminal.id
          }
        }
      );
      if (!mapping.length) {
        await queryInterface.bulkInsert("businessinstitute", [
          {
            business_id: setting.id,
            institute_id: terminal.institute_id,
            terminal_id: terminal.id,
            value: setting.value ?? "",
            createdat: now,
            lastmodifiedat: now,
            createdby: 1,
            lastmodifiedby: 1
          }
        ]);
      }
    }
  }
}

/** @param {import('sequelize').QueryInterface} queryInterface */
export async function down(queryInterface) {
  const sequelize = queryInterface.sequelize;
  const names = DEFAULT_EGRANTALAYA_SETTINGS.map((row) => row.name);
  const [settings] = await sequelize.query(
    `SELECT id FROM businesssettings WHERE name IN (:names)`,
    { replacements: { names } }
  );
  const ids = settings.map((row) => row.id);
  if (ids.length) {
    await sequelize.query(`DELETE FROM businessinstitute WHERE business_id IN (:ids)`, {
      replacements: { ids }
    });
    await sequelize.query(`DELETE FROM businesssettings WHERE id IN (:ids)`, {
      replacements: { ids }
    });
  }
}
