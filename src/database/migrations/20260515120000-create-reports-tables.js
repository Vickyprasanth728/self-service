/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface, Sequelize) {
    const { BIGINT, STRING, BOOLEAN, DATE, TEXT, JSON, INTEGER } = Sequelize;

    const commonAudit = {
      createdat: { type: DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP") },
      lastmodifiedat: { type: DATE, allowNull: true },
      createdby: { type: BIGINT, allowNull: true },
      lastmodifiedby: { type: BIGINT, allowNull: true }
    };

    await queryInterface.createTable("reports", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      report_code: { type: STRING(50), allowNull: false, unique: true },
      report_name: { type: STRING(255), allowNull: false },
      sidebar_name: { type: STRING(255), allowNull: false },
      description: { type: TEXT, allowNull: true },
      query_text: { type: TEXT, allowNull: false },
      is_active: { type: BOOLEAN, allowNull: false, defaultValue: true },
      allow_pdf: { type: BOOLEAN, allowNull: false, defaultValue: true },
      allow_excel: { type: BOOLEAN, allowNull: false, defaultValue: true },
      sort_order: { type: INTEGER, allowNull: false, defaultValue: 0 },
      ...commonAudit
    });

    await queryInterface.createTable("report_filters", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      report_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "reports", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      label_name: { type: STRING(255), allowNull: false },
      placeholder_name: { type: STRING(100), allowNull: false },
      filter_type: {
        type: STRING(50),
        allowNull: false
      },
      is_required: { type: BOOLEAN, allowNull: false, defaultValue: false },
      default_value: { type: TEXT, allowNull: true },
      display_order: { type: INTEGER, allowNull: false, defaultValue: 0 },
      dropdown_query: { type: TEXT, allowNull: true },
      dropdown_static_json: { type: JSON, allowNull: true },
      ...commonAudit
    });

    await queryInterface.createTable("report_execution_logs", {
      id: { type: BIGINT, autoIncrement: true, primaryKey: true },
      report_id: {
        type: BIGINT,
        allowNull: false,
        references: { model: "reports", key: "id" },
        onDelete: "CASCADE",
        onUpdate: "CASCADE"
      },
      users_id: { type: BIGINT, allowNull: false },
      filters_json: { type: JSON, allowNull: true },
      row_count: { type: INTEGER, allowNull: true },
      duration_ms: { type: INTEGER, allowNull: true },
      status: { type: STRING(20), allowNull: false },
      error_message: { type: TEXT, allowNull: true },
      createdat: { type: DATE, allowNull: false, defaultValue: Sequelize.literal("CURRENT_TIMESTAMP") }
    });

    await queryInterface.addIndex("report_filters", ["report_id"], { name: "idx_report_filters_report_id" });
    await queryInterface.addIndex("report_execution_logs", ["report_id"], {
      name: "idx_report_execution_logs_report_id"
    });
    await queryInterface.addIndex("report_execution_logs", ["users_id"], {
      name: "idx_report_execution_logs_users_id"
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable("report_execution_logs");
    await queryInterface.dropTable("report_filters");
    await queryInterface.dropTable("reports");
  }
};
