"use strict";

import { columnExists, tableExists } from "./helpers/migrationHelpers.js";

/**
 * Patrons uses project audit columns (createdat/lastmodifiedat/createdby/lastmodifiedby).
 * Drop accidental created_at/updated_at columns if present.
 */

/** @type {import("sequelize-cli").Migration} */
export default {
  async up(queryInterface, Sequelize) {
    if (!(await tableExists(queryInterface, "patrons"))) {
      return;
    }

    if (!(await columnExists(queryInterface, "patrons", "createdat"))) {
      await queryInterface.addColumn("patrons", "createdat", {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
      });
    }
    if (!(await columnExists(queryInterface, "patrons", "lastmodifiedat"))) {
      await queryInterface.addColumn("patrons", "lastmodifiedat", {
        type: Sequelize.DATE,
        allowNull: true
      });
    }
    if (!(await columnExists(queryInterface, "patrons", "createdby"))) {
      await queryInterface.addColumn("patrons", "createdby", {
        type: Sequelize.BIGINT,
        allowNull: true
      });
    }
    if (!(await columnExists(queryInterface, "patrons", "lastmodifiedby"))) {
      await queryInterface.addColumn("patrons", "lastmodifiedby", {
        type: Sequelize.BIGINT,
        allowNull: true
      });
    }

    if (await columnExists(queryInterface, "patrons", "created_at")) {
      await queryInterface.removeColumn("patrons", "created_at");
    }
    if (await columnExists(queryInterface, "patrons", "updated_at")) {
      await queryInterface.removeColumn("patrons", "updated_at");
    }
  },

  async down(queryInterface, Sequelize) {
    if (!(await tableExists(queryInterface, "patrons"))) {
      return;
    }

    if (!(await columnExists(queryInterface, "patrons", "created_at"))) {
      await queryInterface.addColumn("patrons", "created_at", {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
      });
    }
    if (!(await columnExists(queryInterface, "patrons", "updated_at"))) {
      await queryInterface.addColumn("patrons", "updated_at", {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP")
      });
    }
  }
};
