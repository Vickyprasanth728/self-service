const SETTING = {
  id: 54,
  name: "Block_Duplicate_Book_Uid",
  value: "false",
  data_type: "boolean",
  options: null,
  parent_id: 1
};

/** @param {import('sequelize').QueryInterface} queryInterface */
export async function up(queryInterface) {
  const sequelize = queryInterface.sequelize;
  const now = new Date();

  const [existingById] = await sequelize.query(
    `SELECT id FROM businesssettings WHERE id = :id LIMIT 1`,
    { replacements: { id: SETTING.id } }
  );
  const [existingByName] = await sequelize.query(
    `SELECT id FROM businesssettings WHERE name = :name AND parent_id <=> :parent_id LIMIT 1`,
    { replacements: { name: SETTING.name, parent_id: SETTING.parent_id } }
  );

  if (!existingById.length && !existingByName.length) {
    await queryInterface.bulkInsert("businesssettings", [
      {
        ...SETTING,
        status: true,
        createdat: now,
        lastmodifiedat: now,
        createdby: 1,
        lastmodifiedby: 1
      }
    ]);
  }

  const [settings] = await sequelize.query(
    `SELECT id, value FROM businesssettings WHERE name = :name LIMIT 1`,
    { replacements: { name: SETTING.name } }
  );
  const setting = settings[0];
  if (!setting) {
    return;
  }

  const [terminals] = await sequelize.query(`SELECT id, institute_id FROM terminal WHERE status = 1`);
  for (const terminal of terminals) {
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
          value: "0",
          createdat: now,
          lastmodifiedat: now,
          createdby: 1,
          lastmodifiedby: 1
        }
      ]);
    }
  }
}

/** @param {import('sequelize').QueryInterface} queryInterface */
export async function down(queryInterface) {
  const sequelize = queryInterface.sequelize;
  const [settings] = await sequelize.query(
    `SELECT id FROM businesssettings WHERE name = :name`,
    { replacements: { name: SETTING.name } }
  );
  const ids = settings.map((row) => row.id);
  if (!ids.length) {
    return;
  }
  await sequelize.query(`DELETE FROM businessinstitute WHERE business_id IN (:ids)`, {
    replacements: { ids }
  });
  await sequelize.query(`DELETE FROM businesssettings WHERE id IN (:ids)`, {
    replacements: { ids }
  });
}
