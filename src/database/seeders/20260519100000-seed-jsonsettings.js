const SCREEN_CONFIG_VALUE = `{
  "array": [
    1,
    2,
    4
  ],
  "boolean": true,
  "color": "diamond",
  "null": null,
  "number": 123,
  "object": {
    "a": "b",
    "c": "d"
  },
  "string": "Hello World"
}`;

const FLOW_CONFIG_VALUE =
  '{"array":[1,2,3],"boolean":true,"color":"gold","null":null,"number":123,"object":{},"string":"Hello World"}';

const DEFAULT_JSONSETTINGS = [
  {
    id: 1,
    name: "screenconfig",
    value: SCREEN_CONFIG_VALUE,
    createdat: new Date("2026-05-11T15:06:31"),
    lastmodifiedat: new Date("2026-05-11T15:08:09"),
    createdby: null,
    lastmodifiedby: 1
  },
  {
    id: 2,
    name: "flowconfig",
    value: FLOW_CONFIG_VALUE,
    createdat: new Date("2026-05-11T15:06:31"),
    lastmodifiedat: null,
    createdby: null,
    lastmodifiedby: null
  }
];

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;

    const [existing] = await sequelize.query(
      "SELECT id FROM jsonsettings WHERE name IN ('screenconfig', 'flowconfig') LIMIT 1"
    );
    if (existing.length) {
      return;
    }

    await queryInterface.bulkInsert("jsonsettings", DEFAULT_JSONSETTINGS);

    await sequelize.query("ALTER TABLE jsonsettings AUTO_INCREMENT = 3");
  },

  async down(queryInterface) {
    const sequelize = queryInterface.sequelize;

    await sequelize.query(
      "DELETE FROM jsonsettings WHERE name IN ('screenconfig', 'flowconfig')"
    );
    await sequelize.query("ALTER TABLE jsonsettings AUTO_INCREMENT = 1");
  }
};
