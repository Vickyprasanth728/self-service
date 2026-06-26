/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface, Sequelize) {
    const { BIGINT, STRING, BOOLEAN, DATE, ENUM, JSON, INTEGER, DECIMAL } = Sequelize;

    const commonAudit = {
      createdat: { type: DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP") },
      lastmodifiedat: { type: DATE, allowNull: true },
      createdby: { type: BIGINT, allowNull: true },
      lastmodifiedby: { type: BIGINT, allowNull: true }
    };

    await queryInterface.createTable("institute", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      name: { type: STRING(200), allowNull: false, unique: true },
      status: { type: BOOLEAN, allowNull: false, defaultValue: true },
      ...commonAudit
    });

    await queryInterface.createTable("role", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      name: { type: STRING(150), allowNull: false, unique: true },
      issuperadmin: { type: BOOLEAN, allowNull: false, defaultValue: false },
      status: { type: BOOLEAN, allowNull: false, defaultValue: true },
      ...commonAudit
    });

    await queryInterface.createTable("users", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      username: { type: STRING(150), allowNull: false, unique: true },
      password: { type: STRING(255), allowNull: false },
      status: { type: BOOLEAN, allowNull: false, defaultValue: true },
      role_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "role", key: "id" },
        onDelete: "RESTRICT",
        onUpdate: "CASCADE"
      },
      deletedat: { type: DATE, allowNull: true },
      ...commonAudit
    });

    await queryInterface.createTable("usersinstitutemap", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      users_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "users", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      institute_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "institute", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      ...commonAudit
    });
    await queryInterface.addConstraint("usersinstitutemap", {
      fields: ["users_id", "institute_id"],
      type: "unique",
      name: "uk_usersinstitutemap_user_institute"
    });

    await queryInterface.createTable("fpermissions", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      name: { type: STRING(150), allowNull: false, unique: true },
      parent_id: {
        type: BIGINT,
        allowNull: true,
        references: { model: "fpermissions", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE"
      },
      status: { type: BOOLEAN, allowNull: false, defaultValue: true },
      ...commonAudit
    });

    await queryInterface.createTable("bpermissions", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      name: { type: STRING(150), allowNull: false, unique: true },
      status: { type: BOOLEAN, allowNull: false, defaultValue: true },
      ...commonAudit
    });

    await queryInterface.createTable("rolefpermissions", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      role_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "role", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      fpermissions_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "fpermissions", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      ...commonAudit
    });
    await queryInterface.addConstraint("rolefpermissions", {
      fields: ["role_id", "fpermissions_id"],
      type: "unique",
      name: "uk_rolefpermissions_role_fpermission"
    });

    await queryInterface.createTable("fbpermissions", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      fpermission_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "fpermissions", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      bpermission_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "bpermissions", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      ...commonAudit
    });
    await queryInterface.addConstraint("fbpermissions", {
      fields: ["fpermission_id", "bpermission_id"],
      type: "unique",
      name: "uk_fbpermissions_fpermission_bpermission"
    });

    await queryInterface.createTable("sidebar", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      name: { type: STRING(150), allowNull: false, unique: true },
      icon: { type: STRING(100), allowNull: true },
      navigationtype: { type: STRING(255), allowNull: true },
      flow: { type: STRING(255), allowNull: true },
      route: { type: STRING(255), allowNull: true },
      value: { type: STRING(255), allowNull: true },
      parent_id: {
        type: BIGINT,
        allowNull: true,
        references: { model: "sidebar", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE"
      },
      fpermissions_id: {
        type: BIGINT,
        allowNull: true,
        references: { model: "fpermissions", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE"
      },
      status: { type: BOOLEAN, allowNull: false, defaultValue: true },
      ...commonAudit
    });

    await queryInterface.createTable("businesssettings", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      name: { type: STRING(150), allowNull: false, unique: true },
      value: { type: STRING(500), allowNull: true },
      data_type: { type: ENUM("string", "number", "boolean", "json"), allowNull: false },
      options: { type: STRING(500), allowNull: true },
      parent_id: { type: BIGINT, allowNull: true },
      status: { type: BOOLEAN, allowNull: false, defaultValue: true },
      ...commonAudit
    });

    await queryInterface.createTable("terminal", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      institute_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "institute", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      name: { type: STRING(150), allowNull: false },
      status: { type: BOOLEAN, allowNull: false, defaultValue: true },
      ...commonAudit
    });
    await queryInterface.addConstraint("terminal", {
      fields: ["institute_id", "name"],
      type: "unique",
      name: "uk_terminal_institute_name"
    });

    await queryInterface.createTable("businessinstitute", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      business_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "businesssettings", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      institute_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "institute", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      terminal_id: {
        type: BIGINT,
        allowNull: true,
        references: { model: "terminal", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      value: { type: STRING(500), allowNull: false },
      ...commonAudit
    });
    await queryInterface.addConstraint("businessinstitute", {
      fields: ["business_id", "institute_id", "terminal_id"],
      type: "unique",
      name: "uk_businessinstitute_business_institute_terminal"
    });

    await queryInterface.createTable("institutesidebarsettings", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      institute_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "institute", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      sidebar_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "sidebar", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      terminal_id: {
        type: BIGINT,
        allowNull: true,
        references: { model: "terminal", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      name: { type: STRING(150), allowNull: false },
      value: { type: STRING(255), allowNull: true },
      navigationtype: { type: ENUM("flow", "route", "group"), allowNull: false },
      flow: { type: STRING(255), allowNull: true },
      route: { type: STRING(255), allowNull: true },
      ...commonAudit
    });
    await queryInterface.addConstraint("institutesidebarsettings", {
      fields: ["institute_id", "sidebar_id", "terminal_id"],
      type: "unique",
      name: "uk_iss_institute_sidebar_terminal"
    });

    await queryInterface.createTable("errordetail", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      code: { type: STRING(150), allowNull: false, unique: true },
      name: { type: STRING(255), allowNull: false },
      status: { type: BOOLEAN, allowNull: false, defaultValue: true },
      ...commonAudit
    });

    await queryInterface.createTable("instituteerrormap", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      institute_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "institute", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      terminal_id: {
        type: BIGINT,
        allowNull: true,
        references: { model: "terminal", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      error_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "errordetail", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      value: { type: STRING(500), allowNull: false },
      ...commonAudit
    });
    await queryInterface.addConstraint("instituteerrormap", {
      fields: ["institute_id", "error_id", "terminal_id"],
      type: "unique",
      name: "uk_iem_institute_error_terminal"
    });

    await queryInterface.createTable("screenconfig", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      institute_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "institute", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      terminal_id: {
        type: BIGINT,
        allowNull: true,
        references: { model: "terminal", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      value: { type: JSON, allowNull: false },
      ...commonAudit
    });
    await queryInterface.addConstraint("screenconfig", {
      fields: ["institute_id", "terminal_id"],
      type: "unique",
      name: "uk_screenconfig_institute_terminal"
    });

    await queryInterface.createTable("flowconfig", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      institute_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "institute", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      terminal_id: {
        type: BIGINT,
        allowNull: true,
        references: { model: "terminal", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      value: { type: JSON, allowNull: false },
      ...commonAudit
    });
    await queryInterface.addConstraint("flowconfig", {
      fields: ["institute_id", "terminal_id"],
      type: "unique",
      name: "uk_flowconfig_institute_terminal"
    });

    await queryInterface.createTable("transaction", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      institute_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "institute", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      terminal_id: {
        type: BIGINT,
        allowNull: true,
        references: { model: "terminal", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE"
      },
      type: { type: STRING(50), allowNull: false },
      cardid: { type: STRING(150), allowNull: false },
      bookid: { type: STRING(150), allowNull: false },
      title: { type: STRING(255), allowNull: false },
      duedate: { type: DATE, allowNull: true },
      fine: { type: DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
      status: { type: ENUM("issue", "return", "renew", "fail"), allowNull: false },
      remarks: { type: STRING(500), allowNull: true },
      ...commonAudit
    });

    await queryInterface.createTable("userslog", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      users_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "users", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      logintime: { type: DATE, allowNull: false },
      logouttime: { type: DATE, allowNull: true },
      ...commonAudit
    });

    await queryInterface.createTable("refreshtokens", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      users_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "users", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      token: { type: STRING(600), allowNull: false, unique: true },
      expiresat: { type: DATE, allowNull: false },
      isrevoked: { type: BOOLEAN, allowNull: false, defaultValue: false },
      ...commonAudit
    });

    await queryInterface.createTable("auditlogs", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      users_id: {
        type: BIGINT,
        allowNull: true,
        references: { model: "users", key: "id" },
        onDelete: "SET NULL",
        onUpdate: "CASCADE"
      },
      action: { type: STRING(100), allowNull: false },
      entity_name: { type: STRING(100), allowNull: false },
      entity_id: { type: BIGINT, allowNull: true },
      payload: { type: JSON, allowNull: true },
      ipaddress: { type: STRING(60), allowNull: true },
      useragent: { type: STRING(300), allowNull: true },
      ...commonAudit
    });

    await queryInterface.createTable("lmsconfig", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      institute_id: {
        type: BIGINT,
        allowNull: false,
        unique: true,
        references: { model: "institute", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      communication_type: { type: STRING(30), allowNull: false, defaultValue: "SIP" },
      host: { type: STRING(255), allowNull: false },
      port: { type: INTEGER, allowNull: false },
      username: { type: STRING(150), allowNull: true },
      password: { type: STRING(255), allowNull: true },
      timeout_ms: { type: INTEGER, allowNull: false, defaultValue: 3000 },
      retry_limit: { type: INTEGER, allowNull: false, defaultValue: 2 },
      checksum_enabled: { type: BOOLEAN, allowNull: false, defaultValue: false },
      status: { type: BOOLEAN, allowNull: false, defaultValue: true },
      ...commonAudit
    });

    await queryInterface.addIndex("users", ["username"], { name: "idx_users_username" });
    await queryInterface.addIndex("users", ["role_id"], { name: "idx_users_role" });
    await queryInterface.addIndex("transaction", ["cardid"], { name: "idx_tx_cardid" });
    await queryInterface.addIndex("transaction", ["bookid"], { name: "idx_tx_bookid" });
    await queryInterface.addIndex("transaction", ["createdat"], { name: "idx_tx_createdat" });
    await queryInterface.addIndex("refreshtokens", ["users_id"], { name: "idx_rt_users_id" });
    await queryInterface.addIndex("refreshtokens", ["expiresat"], { name: "idx_rt_expiresat" });
    await queryInterface.addIndex("auditlogs", ["users_id"], { name: "idx_audit_users_id" });
    await queryInterface.addIndex("auditlogs", ["action"], { name: "idx_audit_action" });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("lmsconfig");
    await queryInterface.dropTable("auditlogs");
    await queryInterface.dropTable("refreshtokens");
    await queryInterface.dropTable("userslog");
    await queryInterface.dropTable("transaction");
    await queryInterface.dropTable("flowconfig");
    await queryInterface.dropTable("screenconfig");
    await queryInterface.dropTable("instituteerrormap");
    await queryInterface.dropTable("errordetail");
    await queryInterface.dropTable("institutesidebarsettings");
    await queryInterface.dropTable("businessinstitute");
    await queryInterface.dropTable("terminal");
    await queryInterface.dropTable("businesssettings");
    await queryInterface.dropTable("sidebar");
    await queryInterface.dropTable("fbpermissions");
    await queryInterface.dropTable("rolefpermissions");
    await queryInterface.dropTable("bpermissions");
    await queryInterface.dropTable("fpermissions");
    await queryInterface.dropTable("usersinstitutemap");
    await queryInterface.dropTable("users");
    await queryInterface.dropTable("role");
    await queryInterface.dropTable("institute");
  }
};
