import { runPlatformBootstrap } from "../bootstrap/platformDefaults.js";
import { DEFAULT_BUSINESS_SETTINGS_ID_MAX } from "../bootstrap/seedDefaultBusinessSettings.js";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up() {
    await runPlatformBootstrap();
  },

  async down(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const maxId = DEFAULT_BUSINESS_SETTINGS_ID_MAX;

    await sequelize.query(
      "DELETE FROM terminal WHERE institute_id = 1 AND name = 'Default terminal'"
    );

    await sequelize.query(
      `DELETE FROM businessinstitute WHERE business_id BETWEEN 1 AND ${maxId}`
    );

    await sequelize.query(`DELETE FROM businesssettings WHERE id BETWEEN 1 AND ${maxId}`);
  }
};
