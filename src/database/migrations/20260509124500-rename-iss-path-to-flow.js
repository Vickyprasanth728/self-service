/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface, Sequelize) {
    const table = "institutesidebarsettings";
    const description = await queryInterface.describeTable(table);

    if (description.path && !description.flow) {
      await queryInterface.renameColumn(table, "path", "flow");
    }

    await queryInterface.changeColumn(table, "navigationtype", {
      type: Sequelize.ENUM("flow", "route", "group"),
      allowNull: false
    });
  },

  async down(queryInterface, Sequelize) {
    const table = "institutesidebarsettings";
    const description = await queryInterface.describeTable(table);

    if (description.flow && !description.path) {
      await queryInterface.renameColumn(table, "flow", "path");
    }

    await queryInterface.changeColumn(table, "navigationtype", {
      type: Sequelize.ENUM("path", "route", "group"),
      allowNull: false
    });
  }
};
