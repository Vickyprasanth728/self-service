"use strict";

import { tableExists, columnExists, addIndexIfMissing } from "./helpers/migrationHelpers.js";

async function ensureCreatedAt(queryInterface, Sequelize, table) {
  if (!(await tableExists(queryInterface, table))) return;
  if (await columnExists(queryInterface, table, "created_at")) return;
  await queryInterface.addColumn(table, "created_at", {
    type: Sequelize.DATE,
    allowNull: false,
    defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
  });
}

async function ensurePatronAuditColumns(queryInterface, Sequelize) {
  if (!(await tableExists(queryInterface, "patrons"))) return;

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
}

/** @type {import("sequelize-cli").Migration} */
export default {
  async up(queryInterface, Sequelize) {
    if (!(await tableExists(queryInterface, "patrons"))) {
      await queryInterface.createTable("patrons", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        patron_id: { type: Sequelize.STRING(50), allowNull: false },
        institute_id: { type: Sequelize.INTEGER, allowNull: false },
        terminal_id: { type: Sequelize.INTEGER, allowNull: false },
        name: { type: Sequelize.STRING(150), allowNull: false },
        mobile_no: { type: Sequelize.STRING(20), allowNull: true },
        email: { type: Sequelize.STRING(150), allowNull: true },
        status: {
          type: Sequelize.ENUM("active", "inactive"),
          allowNull: false,
          defaultValue: "active"
        },
        createdat: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
        },
        lastmodifiedat: { type: Sequelize.DATE, allowNull: true },
        createdby: { type: Sequelize.BIGINT, allowNull: true },
        lastmodifiedby: { type: Sequelize.BIGINT, allowNull: true }
      });
    } else {
      await ensurePatronAuditColumns(queryInterface, Sequelize);
    }

    await addIndexIfMissing(queryInterface, "patrons", ["patron_id", "institute_id"], {
      name: "uk_patron_institute",
      unique: true
    });
    await addIndexIfMissing(queryInterface, "patrons", ["email", "institute_id"], {
      name: "uk_patron_email_institute",
      unique: true
    });
    await addIndexIfMissing(queryInterface, "patrons", ["mobile_no", "institute_id"], {
      name: "uk_patron_mobile_institute",
      unique: true
    });

    if (!(await tableExists(queryInterface, "patron_faces"))) {
      await queryInterface.createTable("patron_faces", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        patron_id: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: "patrons", key: "id" },
          onDelete: "CASCADE",
          onUpdate: "CASCADE"
        },
        pose: {
          type: Sequelize.ENUM("front", "left", "right", "up", "down"),
          allowNull: false,
          defaultValue: "front"
        },
        face_embedding: { type: Sequelize.JSON, allowNull: false },
        face_image: { type: Sequelize.STRING(500), allowNull: true },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
        }
      });
    } else {
      await ensureCreatedAt(queryInterface, Sequelize, "patron_faces");
    }

    if (!(await tableExists(queryInterface, "face_logs"))) {
      await queryInterface.createTable("face_logs", {
        id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
        patron_id: { type: Sequelize.INTEGER, allowNull: true },
        institute_id: { type: Sequelize.INTEGER, allowNull: true },
        terminal_id: { type: Sequelize.INTEGER, allowNull: true },
        confidence: { type: Sequelize.DECIMAL(5, 4), allowNull: true },
        source: { type: Sequelize.STRING(50), allowNull: false, defaultValue: "terminal" },
        recognized: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        created_at: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
        }
      });
    } else {
      await ensureCreatedAt(queryInterface, Sequelize, "face_logs");
    }

    await addIndexIfMissing(queryInterface, "face_logs", ["created_at"], {
      name: "idx_face_logs_created"
    });
  },

  async down(queryInterface) {
    if (await tableExists(queryInterface, "face_logs")) {
      await queryInterface.dropTable("face_logs");
    }
    if (await tableExists(queryInterface, "patron_faces")) {
      await queryInterface.dropTable("patron_faces");
    }
    if (await tableExists(queryInterface, "patrons")) {
      await queryInterface.dropTable("patrons");
    }
  }
};
