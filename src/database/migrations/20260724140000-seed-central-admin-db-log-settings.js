const SETTINGS = [
  {
    id: 56,
    name: "db_log",
    value: "web",
    data_type: "string",
    options: null,
    parent_id: 1,
    instituteDefault: "web"
  },
  {
    id: 57,
    name: "CENTRAL_ADMIN_API_URL",
    value: "",
    data_type: "string",
    options: null,
    parent_id: 1,
    instituteDefault: ""
  }
];

/** @param {import('sequelize').QueryInterface} queryInterface */
export async function up(queryInterface) {
  const sequelize = queryInterface.sequelize;
  const now = new Date();

  for (const setting of SETTINGS) {
    const [existingById] = await sequelize.query(
      `SELECT id FROM businesssettings WHERE id = :id LIMIT 1`,
      { replacements: { id: setting.id } }
    );
    const [existingByName] = await sequelize.query(
      `SELECT id FROM businesssettings WHERE name = :name AND parent_id <=> :parent_id LIMIT 1`,
      { replacements: { name: setting.name, parent_id: setting.parent_id } }
    );

    if (!existingById.length && !existingByName.length) {
      await queryInterface.bulkInsert("businesssettings", [
        {
          id: setting.id,
          name: setting.name,
          value: setting.value,
          data_type: setting.data_type,
          options: setting.options,
          parent_id: setting.parent_id,
          status: true,
          createdat: now,
          lastmodifiedat: now,
          createdby: 1,
          lastmodifiedby: 1
        }
      ]);
    }
  }

  const [terminals] = await sequelize.query(`SELECT id, institute_id FROM terminal WHERE status = 1`);

  for (const settingDef of SETTINGS) {
    const [settings] = await sequelize.query(
      `SELECT id, value FROM businesssettings WHERE name = :name LIMIT 1`,
      { replacements: { name: settingDef.name } }
    );
    const setting = settings[0];
    if (!setting) {
      continue;
    }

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
            value: settingDef.instituteDefault,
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
  const names = SETTINGS.map((s) => s.name);
  const [settings] = await sequelize.query(
    `SELECT id FROM businesssettings WHERE name IN (:names)`,
    { replacements: { names } }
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
