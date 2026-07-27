"use strict";

import { tableExists } from "./helpers/migrationHelpers.js";

/** @type {import("sequelize-cli").Migration} */
export default {
  async up(queryInterface, Sequelize) {
    if (!(await tableExists(queryInterface, "license"))) {
      await queryInterface.createTable("license", {
        id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true },
        license_id: { type: Sequelize.STRING(50), allowNull: false, unique: true },
        institute_id: {
          type: Sequelize.BIGINT,
          allowNull: false,
          references: { model: "institute", key: "id" },
          onDelete: "RESTRICT",
          onUpdate: "CASCADE"
        },
        terminal_id: {
          type: Sequelize.BIGINT,
          allowNull: false,
          references: { model: "terminal", key: "id" },
          onDelete: "RESTRICT",
          onUpdate: "CASCADE"
        },
        software_name: { type: Sequelize.STRING(150), allowNull: false },
        hardware_key: { type: Sequelize.STRING(64), allowNull: false, unique: true },
        activation_key: { type: Sequelize.TEXT, allowNull: true },
        activation_server_key: { type: Sequelize.STRING(64), allowNull: true },
        hardware_encrypted: { type: Sequelize.TEXT, allowNull: true },
        machine_id: { type: Sequelize.STRING(150), allowNull: false },
        card_reader_serial: { type: Sequelize.STRING(150), allowNull: true },
        book_reader_serial: { type: Sequelize.STRING(150), allowNull: true },
        agent_version: { type: Sequelize.STRING(150), allowNull: true },
        expiry_date: { type: Sequelize.DATEONLY, allowNull: true },
        status: {
          type: Sequelize.ENUM("ACTIVE", "EXPIRED", "REVOKED", "PENDING"),
          allowNull: false,
          defaultValue: "PENDING"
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

      await queryInterface.addIndex("license", ["status"], { name: "idx_license_status" });
      await queryInterface.addIndex("license", ["institute_id"], { name: "idx_license_institute_id" });
      await queryInterface.addIndex("license", ["terminal_id"], { name: "idx_license_terminal_id" });
    }

    if (!(await tableExists(queryInterface, "license_audit_log"))) {
      await queryInterface.createTable("license_audit_log", {
        id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true },
        license_id: { type: Sequelize.STRING(50), allowNull: true },
        action: { type: Sequelize.STRING(50), allowNull: false },
        request_payload: { type: Sequelize.TEXT, allowNull: true },
        response_code: { type: Sequelize.STRING(80), allowNull: true },
        ip_address: { type: Sequelize.STRING(64), allowNull: true },
        createdat: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
        }
      });

      await queryInterface.addIndex("license_audit_log", ["license_id"], {
        name: "idx_license_audit_log_license_id"
      });
      await queryInterface.addIndex("license_audit_log", ["action"], {
        name: "idx_license_audit_log_action"
      });
    }

    if (!(await tableExists(queryInterface, "license_renew"))) {
      await queryInterface.createTable("license_renew", {
        id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true },
        license_id: { type: Sequelize.STRING(50), allowNull: false },
        software_name: { type: Sequelize.STRING(150), allowNull: false },
        institute_name: { type: Sequelize.STRING(200), allowNull: false },
        terminal_name: { type: Sequelize.STRING(150), allowNull: false },
        expire_date: { type: Sequelize.DATEONLY, allowNull: true },
        hardware_details: { type: Sequelize.TEXT, allowNull: true },
        createdat: {
          type: Sequelize.DATE,
          allowNull: false,
          defaultValue: Sequelize.literal("CURRENT_TIMESTAMP")
        },
        lastmodifiedat: { type: Sequelize.DATE, allowNull: true },
        createdby: { type: Sequelize.BIGINT, allowNull: true },
        lastmodifiedby: { type: Sequelize.BIGINT, allowNull: true }
      });

      await queryInterface.addIndex("license_renew", ["license_id"], {
        name: "idx_license_renew_license_id"
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable("license_renew");
    await queryInterface.dropTable("license_audit_log");
    await queryInterface.dropTable("license");
  }
};
