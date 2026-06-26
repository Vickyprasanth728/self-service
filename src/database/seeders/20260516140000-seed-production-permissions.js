import {
  PROD_BPERMISSION_NAMES,
  PROD_FPERMISSION_ROOT_NAMES,
  PROD_FPERMISSION_MANAGE_CHILDREN,
  PROD_FPERMISSION_DEFAULT_SETTINGS_CHILDREN,
  PROD_CONTROL_SETTINGS_ACTIONS,
  PROD_FPERMISSION_ACTIONS,
  PROD_SIDEBAR_STEPS
} from "./data/productionPermissionData.js";
import {
  isProductionPermissionLayout,
  removeLegacyGenericPermissions,
  syncTableAutoIncrement,
  wipePermissionTables
} from "../utils/permissionAutoIncrement.js";

const normalizeName = (value) => String(value).trim().toLowerCase();

const audit = (createdby = 1) => ({
  status: true,
  createdby,
  createdat: new Date()
});

/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;

    if (await isProductionPermissionLayout(sequelize)) {
      return;
    }

    await sequelize.transaction(async (transaction) => {
      await wipePermissionTables(sequelize, transaction);
      await removeLegacyGenericPermissions(queryInterface, sequelize, transaction);

      await insertBpermissions(queryInterface, transaction);
      const featureIdByName = await insertFpermissions(queryInterface, transaction);
      await insertFbpermissions(queryInterface, sequelize, transaction);
      await grantSuperadminAllFeatures(sequelize, transaction);
      await insertSidebar(queryInterface, sequelize, featureIdByName, transaction);

      await syncTableAutoIncrement(sequelize, "bpermissions", transaction);
      await syncTableAutoIncrement(sequelize, "fpermissions", transaction);
      await syncTableAutoIncrement(sequelize, "sidebar", transaction);
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.bulkDelete("sidebar", null, {});
    await queryInterface.bulkDelete("rolefpermissions", { role_id: 1 }, {});
    await queryInterface.bulkDelete("fbpermissions", null, {});
    await queryInterface.bulkDelete("fpermissions", null, {});
    await queryInterface.bulkDelete(
      "bpermissions",
      {
        name: { [Sequelize.Op.in]: PROD_BPERMISSION_NAMES }
      },
      {}
    );
  }
};

const insertBpermissions = async (queryInterface, transaction) => {
  const sequelize = queryInterface.sequelize;
  const [existing] = await sequelize.query("SELECT name FROM bpermissions", { transaction });
  const existingNames = new Set(existing.map((row) => normalizeName(row.name)));

  const rows = PROD_BPERMISSION_NAMES.filter((name) => !existingNames.has(normalizeName(name))).map(
    (name) => ({ name, ...audit() })
  );

  if (rows.length) {
    await queryInterface.bulkInsert("bpermissions", rows, { transaction });
  }
};

const loadFeatureMap = async (sequelize, transaction) => {
  const [rows] = await sequelize.query("SELECT id, name FROM fpermissions", { transaction });
  return new Map(rows.map((row) => [normalizeName(row.name), Number(row.id)]));
};

const insertFpermissions = async (queryInterface, transaction) => {
  const sequelize = queryInterface.sequelize;
  let featureIdByName = await loadFeatureMap(sequelize, transaction);
  const existingNames = () => new Set(featureIdByName.keys());

  const insertByNames = async (names, parentName = null) => {
    const parentId = parentName ? featureIdByName.get(normalizeName(parentName)) ?? null : null;
    const toInsert = names
      .filter((name) => !existingNames().has(normalizeName(name)))
      .map((name) => ({
        name,
        parent_id: parentId,
        ...audit()
      }));

    if (toInsert.length) {
      await queryInterface.bulkInsert("fpermissions", toInsert, { transaction });
      featureIdByName = await loadFeatureMap(sequelize, transaction);
    }
  };

  await insertByNames(PROD_FPERMISSION_ROOT_NAMES);
  await insertByNames(PROD_FPERMISSION_MANAGE_CHILDREN, "Manage");
  await insertByNames(PROD_FPERMISSION_DEFAULT_SETTINGS_CHILDREN, "Default Settings");
  await insertByNames(PROD_CONTROL_SETTINGS_ACTIONS, "Control Settings");

  for (const [name, parentName] of PROD_FPERMISSION_ACTIONS) {
    await insertByNames([name], parentName);
  }

  return featureIdByName;
};

/** Same as prod: INSERT fbpermissions ... ON LOWER(fp.name) = LOWER(bp.name) */
const insertFbpermissions = async (queryInterface, sequelize, transaction) => {
  const [existingFb] = await sequelize.query(
    "SELECT fpermission_id, bpermission_id FROM fbpermissions",
    { transaction }
  );
  const existingKeys = new Set(
    existingFb.map((row) => `${row.fpermission_id}:${row.bpermission_id}`)
  );

  const [pairs] = await sequelize.query(
    `SELECT fp.id AS fpermission_id, bp.id AS bpermission_id
     FROM fpermissions fp
     INNER JOIN bpermissions bp ON LOWER(fp.name) = LOWER(bp.name)`,
    { transaction }
  );

  const rows = pairs
    .filter((row) => !existingKeys.has(`${row.fpermission_id}:${row.bpermission_id}`))
    .map((row) => ({
      fpermission_id: row.fpermission_id,
      bpermission_id: row.bpermission_id,
      createdby: 1,
      createdat: new Date()
    }));

  if (rows.length) {
    await queryInterface.bulkInsert("fbpermissions", rows, { transaction });
  }

  const [reportFeature] = await sequelize.query(
    "SELECT id FROM fpermissions WHERE name = 'Reports' LIMIT 1",
    { transaction }
  );
  const [reportBp] = await sequelize.query(
    "SELECT id FROM bpermissions WHERE name = 'Report' LIMIT 1",
    { transaction }
  );
  if (reportFeature.length && reportBp.length) {
    const key = `${reportFeature[0].id}:${reportBp[0].id}`;
    if (!existingKeys.has(key)) {
      await queryInterface.bulkInsert(
        "fbpermissions",
        [
          {
            fpermission_id: reportFeature[0].id,
            bpermission_id: reportBp[0].id,
            createdby: 1,
            createdat: new Date()
          }
        ],
        { transaction }
      );
    }
  }

  const runtimeModuleLinks = [["Issue", "Viewdashboard"]];
  for (const [featureName, bpermissionName] of runtimeModuleLinks) {
    const [featureRows] = await sequelize.query(
      "SELECT id FROM fpermissions WHERE name = :name LIMIT 1",
      { replacements: { name: featureName }, transaction }
    );
    const [bpRows] = await sequelize.query(
      "SELECT id FROM bpermissions WHERE name = :name LIMIT 1",
      { replacements: { name: bpermissionName }, transaction }
    );
    if (!featureRows.length || !bpRows.length) {
      continue;
    }
    const key = `${featureRows[0].id}:${bpRows[0].id}`;
    if (!existingKeys.has(key)) {
      await queryInterface.bulkInsert(
        "fbpermissions",
        [
          {
            fpermission_id: featureRows[0].id,
            bpermission_id: bpRows[0].id,
            createdby: 1,
            createdat: new Date()
          }
        ],
        { transaction }
      );
      existingKeys.add(key);
    }
  }
};

const grantSuperadminAllFeatures = async (sequelize, transaction) => {
  const [roles] = await sequelize.query(
    "SELECT id FROM role WHERE name = 'Superadmin' LIMIT 1",
    { transaction }
  );
  if (!roles.length) {
    return;
  }
  const roleId = roles[0].id;

  await sequelize.query(
    `INSERT INTO rolefpermissions (role_id, fpermissions_id, createdby, createdat)
     SELECT :roleId, fp.id, 1, NOW()
     FROM fpermissions fp
     WHERE NOT EXISTS (
       SELECT 1 FROM rolefpermissions rf
       WHERE rf.role_id = :roleId AND rf.fpermissions_id = fp.id
     )`,
    { replacements: { roleId }, transaction }
  );
};

const resolveSidebarParentId = async (sequelize, parentName, transaction) => {
  if (!parentName) {
    return null;
  }
  const [rows] = await sequelize.query(
    "SELECT id FROM sidebar WHERE name = :name ORDER BY id ASC LIMIT 1",
    { replacements: { name: parentName }, transaction }
  );
  return rows[0]?.id ?? null;
};

const insertSidebarBatch = async (
  queryInterface,
  sequelize,
  rows,
  featureIdByName,
  transaction
) => {
  const batchRows = [];

  for (const row of rows) {
    const [name, icon, navigationtype, flow, route, value, parentName, fpermissionName] = row;
    const parentId = await resolveSidebarParentId(sequelize, parentName, transaction);

    batchRows.push({
      name,
      icon,
      navigationtype,
      flow,
      route,
      value,
      parent_id: parentId,
      fpermissions_id: featureIdByName.get(normalizeName(fpermissionName)) ?? null,
      ...audit()
    });
  }

  if (batchRows.length) {
    await queryInterface.bulkInsert("sidebar", batchRows, { transaction });
  }
};

const insertSidebar = async (queryInterface, sequelize, featureIdByName, transaction) => {
  await sequelize.query("ALTER TABLE sidebar AUTO_INCREMENT = 1", { transaction });

  for (const stepRows of PROD_SIDEBAR_STEPS) {
    await insertSidebarBatch(queryInterface, sequelize, stepRows, featureIdByName, transaction);
  }
};
