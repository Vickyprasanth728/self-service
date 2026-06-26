import bcrypt from "bcrypt";
import {
  DEFAULT_SUPERADMIN_PASSWORD,
  DEFAULT_SUPERADMIN_USERNAME
} from "../constants/defaultCredentials.js";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const [existingRole] = await sequelize.query("SELECT id FROM role WHERE name = 'Superadmin' LIMIT 1");
    if (existingRole.length) {
      return;
    }

    const now = new Date();
    const passwordHash = await bcrypt.hash(DEFAULT_SUPERADMIN_PASSWORD, 10);

    await queryInterface.bulkInsert("role", [
      {
        id: 1,
        name: "Superadmin",
        issuperadmin: true,
        status: true,
        createdby: 1,
        createdat: now
      }
    ]);

    await queryInterface.bulkInsert("institute", [
      { id: 1, name: "Default institute", status: true, createdat: now }
    ]);

    await queryInterface.bulkInsert("users", [
      {
        id: 1,
        username: DEFAULT_SUPERADMIN_USERNAME,
        password: passwordHash,
        email: "superadmin@selfservice.local",
        mobileno: "9000000001",
        status: true,
        role_id: 1,
        createdat: now
      }
    ]);

    await queryInterface.bulkInsert("usersinstitutemap", [
      {
        users_id: 1,
        institute_id: 1,
        createdat: now
      }
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete("usersinstitutemap", null, {});
    await queryInterface.bulkDelete("users", null, {});
    await queryInterface.bulkDelete("institute", null, {});
    await queryInterface.bulkDelete("role", null, {});
  }
};
