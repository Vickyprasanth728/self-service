const hierarchyTables = [
  { table: "fpermissions", indexName: "uk_fpermissions_name_parent" },
  { table: "sidebar", indexName: "uk_sidebar_name_parent" },
  { table: "businesssettings", indexName: "uk_businesssettings_name_parent" }
];

const removeLegacyNameIndex = async (queryInterface, table) => {
  const indexes = await queryInterface.showIndex(table);
  const legacyIndexes = indexes.filter(
    (index) =>
      index.unique &&
      index.fields.length === 1 &&
      index.fields[0].attribute === "name"
  );

  for (const index of legacyIndexes) {
    await queryInterface.removeIndex(table, index.name);
  }
};

export default {
  async up(queryInterface) {
    for (const { table, indexName } of hierarchyTables) {
      await removeLegacyNameIndex(queryInterface, table);
      await queryInterface.addIndex(table, ["name", "parent_id"], {
        unique: true,
        name: indexName
      });
    }
  },

  async down(queryInterface) {
    for (const { table, indexName } of hierarchyTables) {
      await queryInterface.removeIndex(table, indexName);
      await queryInterface.addIndex(table, ["name"], {
        unique: true,
        name: `${table}_name`
      });
    }
  }
};
