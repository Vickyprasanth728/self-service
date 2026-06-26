"use strict";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const now = new Date();

    const [settingsRoot] = await sequelize.query(
      `SELECT id FROM businesssettings WHERE name = 'Settings' AND parent_id IS NULL LIMIT 1`
    );
    const settingsParentId = settingsRoot[0]?.id;
    if (!settingsParentId) {
      return;
    }

    const [existing] = await sequelize.query(
      `SELECT id FROM businesssettings WHERE name = 'communicationType' LIMIT 1`
    );
    let communicationTypeId = existing[0]?.id;

    if (!communicationTypeId) {
      await queryInterface.bulkInsert("businesssettings", [
        {
          id: 21,
          name: "communicationType",
          value: "NCIP",
          data_type: "string",
          options: null,
          parent_id: settingsParentId,
          status: true,
          createdat: now,
          lastmodifiedat: now,
          createdby: 1,
          lastmodifiedby: 1
        }
      ]);
      communicationTypeId = 21;
    }

    const [terminals] = await sequelize.query(
      `SELECT id, institute_id FROM terminal WHERE status = 1`
    );

    for (const terminal of terminals) {
      const [mapping] = await sequelize.query(
        `SELECT id FROM businessinstitute
         WHERE business_id = :businessId
           AND institute_id = :instituteId
           AND terminal_id = :terminalId
         LIMIT 1`,
        {
          replacements: {
            businessId: communicationTypeId,
            instituteId: terminal.institute_id,
            terminalId: terminal.id
          }
        }
      );

      if (!mapping.length) {
        await queryInterface.bulkInsert("businessinstitute", [
          {
            business_id: communicationTypeId,
            institute_id: terminal.institute_id,
            terminal_id: terminal.id,
            value: "NCIP",
            createdat: now,
            lastmodifiedat: now,
            createdby: 1,
            lastmodifiedby: 1
          }
        ]);
      }
    }
  },

  async down(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const [row] = await sequelize.query(
      `SELECT id FROM businesssettings WHERE name = 'communicationType' LIMIT 1`
    );
    const id = row[0]?.id;
    if (!id) {
      return;
    }
    await sequelize.query(`DELETE FROM businessinstitute WHERE business_id = ${Number(id)}`);
    await sequelize.query(`DELETE FROM businesssettings WHERE id = ${Number(id)}`);
  }
};
