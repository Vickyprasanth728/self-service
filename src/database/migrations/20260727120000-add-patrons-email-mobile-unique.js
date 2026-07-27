"use strict";

import { addIndexIfMissing, removeIndexIfPresent, tableExists } from "./helpers/migrationHelpers.js";

/**
 * Unique email / mobile_no per institute (same scope as patron_id).
 * NULL values remain allowed (multiple NULLs are not unique conflicts in MariaDB/MySQL).
 */

/** @type {import("sequelize-cli").Migration} */
export default {
  async up(queryInterface) {
    if (!(await tableExists(queryInterface, "patrons"))) {
      return;
    }

    // Normalize blanks to NULL so empty optional fields do not collide on unique indexes.
    await queryInterface.sequelize.query(`
      UPDATE patrons
      SET email = NULL
      WHERE email IS NOT NULL AND TRIM(email) = ''
    `);
    await queryInterface.sequelize.query(`
      UPDATE patrons
      SET mobile_no = NULL
      WHERE mobile_no IS NOT NULL AND TRIM(mobile_no) = ''
    `);

    await addIndexIfMissing(queryInterface, "patrons", ["email", "institute_id"], {
      name: "uk_patron_email_institute",
      unique: true
    });
    await addIndexIfMissing(queryInterface, "patrons", ["mobile_no", "institute_id"], {
      name: "uk_patron_mobile_institute",
      unique: true
    });
  },

  async down(queryInterface) {
    if (!(await tableExists(queryInterface, "patrons"))) {
      return;
    }
    await removeIndexIfPresent(queryInterface, "patrons", "uk_patron_mobile_institute");
    await removeIndexIfPresent(queryInterface, "patrons", "uk_patron_email_institute");
  }
};
