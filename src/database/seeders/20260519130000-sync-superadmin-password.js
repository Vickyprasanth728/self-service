import bcrypt from "bcrypt";
import {
  DEFAULT_SUPERADMIN_PASSWORD,
  DEFAULT_SUPERADMIN_USERNAME
} from "../constants/defaultCredentials.js";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const passwordHash = await bcrypt.hash(DEFAULT_SUPERADMIN_PASSWORD, 10);

    await sequelize.query("UPDATE users SET password = ? WHERE username = ?", {
      replacements: [passwordHash, DEFAULT_SUPERADMIN_USERNAME]
    });
  },

  async down() {
    // Password cannot be restored; re-run core seed on a fresh DB if needed.
  }
};
