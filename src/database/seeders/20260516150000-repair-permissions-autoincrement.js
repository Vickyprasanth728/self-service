/**
 * Syncs AUTO_INCREMENT to MAX(id)+1 after permission data exists.
 */
import { syncTableAutoIncrement } from "../utils/permissionAutoIncrement.js";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;
    await sequelize.transaction(async (transaction) => {
      const bpNext = await syncTableAutoIncrement(sequelize, "bpermissions", transaction);
      const fpNext = await syncTableAutoIncrement(sequelize, "fpermissions", transaction);
      const sbNext = await syncTableAutoIncrement(sequelize, "sidebar", transaction);
      console.log(`  bpermissions AUTO_INCREMENT → ${bpNext}`);
      console.log(`  fpermissions AUTO_INCREMENT → ${fpNext}`);
      console.log(`  sidebar AUTO_INCREMENT → ${sbNext}`);
    });
  },

  async down() {}
};
