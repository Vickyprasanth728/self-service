"use strict";

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface, Sequelize) {
    const table = "lmsconfig";

    const [foreignKeys] = await queryInterface.sequelize.query(
      `SELECT CONSTRAINT_NAME AS constraintName
       FROM information_schema.KEY_COLUMN_USAGE
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = '${table}'
         AND COLUMN_NAME = 'institute_id'
         AND REFERENCED_TABLE_NAME IS NOT NULL`
    );

    for (const row of foreignKeys) {
      await queryInterface.removeConstraint(table, row.constraintName);
    }

    await queryInterface.changeColumn(table, "institute_id", {
      type: Sequelize.BIGINT,
      allowNull: false
    });

    const indexes = await queryInterface.showIndex(table);
    const indexNames = new Set(indexes.map((row) => row.name));

    for (const name of indexNames) {
      if (name === "PRIMARY" || name === "uq_lmsconfig_institute_comm_type") {
        continue;
      }
      const entry = indexes.find((row) => row.name === name);
      const isInstituteOnlyIndex =
        entry?.unique &&
        Array.isArray(entry.fields) &&
        entry.fields.length === 1 &&
        (entry.fields[0]?.attribute === "institute_id" || entry.fields[0] === "institute_id");

      if (isInstituteOnlyIndex) {
        await queryInterface.removeIndex(table, name);
      }
    }

    if (!indexNames.has("uq_lmsconfig_institute_comm_type")) {
      await queryInterface.addIndex(table, ["institute_id", "communication_type"], {
        unique: true,
        name: "uq_lmsconfig_institute_comm_type"
      });
    }

    const hasFk = foreignKeys.length > 0;
    if (hasFk) {
      await queryInterface.addConstraint(table, {
        fields: ["institute_id"],
        type: "foreign key",
        name: "fk_lmsconfig_institute_id",
        references: {
          table: "institute",
          field: "id"
        },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      });
    }
  },

  async down(queryInterface, Sequelize) {
    const table = "lmsconfig";

    try {
      await queryInterface.removeConstraint(table, "fk_lmsconfig_institute_id");
    } catch {
      // constraint may use legacy auto-generated name
      const [foreignKeys] = await queryInterface.sequelize.query(
        `SELECT CONSTRAINT_NAME AS constraintName
         FROM information_schema.KEY_COLUMN_USAGE
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = '${table}'
           AND COLUMN_NAME = 'institute_id'
           AND REFERENCED_TABLE_NAME IS NOT NULL`
      );
      for (const row of foreignKeys) {
        await queryInterface.removeConstraint(table, row.constraintName);
      }
    }

    const indexes = await queryInterface.showIndex(table);
    const indexNames = indexes.map((row) => row.name);

    if (indexNames.includes("uq_lmsconfig_institute_comm_type")) {
      await queryInterface.removeIndex(table, "uq_lmsconfig_institute_comm_type");
    }

    await queryInterface.changeColumn(table, "institute_id", {
      type: Sequelize.BIGINT,
      allowNull: false,
      unique: true
    });

    await queryInterface.addConstraint(table, {
      fields: ["institute_id"],
      type: "foreign key",
      name: "fk_lmsconfig_institute_id",
      references: {
        table: "institute",
        field: "id"
      },
      onDelete: "CASCADE",
      onUpdate: "CASCADE"
    });
  }
};
