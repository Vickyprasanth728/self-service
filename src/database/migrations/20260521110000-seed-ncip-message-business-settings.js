import { DEFAULT_NCIP_MESSAGE_SETTINGS } from "../bootstrap/data/defaultNcipMessageSettings.js";

/** @param {import('sequelize').QueryInterface} queryInterface */
export async function up(queryInterface) {
  const sequelize = queryInterface.sequelize;
  const now = new Date();

  const [ncipParent] = await sequelize.query(
    `SELECT id FROM businesssettings WHERE name = 'NCIP' AND parent_id IS NULL LIMIT 1`
  );
  const parentId = ncipParent[0]?.id ?? 14;

  for (const row of DEFAULT_NCIP_MESSAGE_SETTINGS) {
    const [existing] = await sequelize.query(
      `SELECT id FROM businesssettings WHERE name = :name LIMIT 1`,
      { replacements: { name: row.name } }
    );
    if (existing.length) {
      continue;
    }

    await queryInterface.bulkInsert("businesssettings", [
      {
        ...row,
        parent_id: parentId,
        status: true,
        createdat: now,
        lastmodifiedat: now,
        createdby: 1,
        lastmodifiedby: 1
      }
    ]);
  }

  const [terminals] = await sequelize.query(`SELECT id, institute_id FROM terminal WHERE status = 1`);
  const [ncipSettings] = await sequelize.query(
    `SELECT id, name, value FROM businesssettings WHERE name IN (:names)`,
    {
      replacements: {
        names: DEFAULT_NCIP_MESSAGE_SETTINGS.map((r) => r.name)
      }
    }
  );

  for (const terminal of terminals) {
    for (const setting of ncipSettings) {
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
  const names = DEFAULT_NCIP_MESSAGE_SETTINGS.map((r) => r.name);
  const [rows] = await sequelize.query(
    `SELECT id FROM businesssettings WHERE name IN (:names)`,
    { replacements: { names } }
  );
  const ids = rows.map((r) => r.id);
  if (!ids.length) {
    return;
  }
  await sequelize.query(`DELETE FROM businessinstitute WHERE business_id IN (${ids.join(",")})`);
  await sequelize.query(`DELETE FROM businesssettings WHERE id IN (${ids.join(",")})`);
}
