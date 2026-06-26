import {
  DEFAULT_BUSINESS_SETTINGS_ID_MAX,
  seedDefaultBusinessSettings
} from "../bootstrap/seedDefaultBusinessSettings.js";

/** @type {import("sequelize-cli").Migration} */
export default {
  async up(queryInterface) {
    const inserted = await seedDefaultBusinessSettings(queryInterface);
    if (inserted.length) {
      console.log(`Default businesssettings seeded (${inserted.length}): ${inserted.join(", ")}`);
    }
  },

  async down(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const maxId = DEFAULT_BUSINESS_SETTINGS_ID_MAX;

    await sequelize.query(
      `DELETE FROM businessinstitute WHERE business_id BETWEEN 1 AND ${maxId}`
    );
    await sequelize.query(`DELETE FROM businesssettings WHERE id BETWEEN 1 AND ${maxId}`);
  }
};
