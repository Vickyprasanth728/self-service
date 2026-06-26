import { LEGACY_BPERMISSIONS } from "./20260512153000-seed-legacy-bpermissions.js";
import { LEGACY_FPERMISSIONS } from "./20260512154000-seed-legacy-fpermissions-sidebar.js";

const normalizeName = (value) => String(value).trim().toLowerCase();

const LEGACY_BPERMISSION_NAMES = [...new Set(LEGACY_BPERMISSIONS.map(([, name]) => name))];
const LEGACY_FPERMISSION_NAMES = [...new Set(LEGACY_FPERMISSIONS.map(([, name]) => name))];

const BPERMISSION_NAME_ALIASES = new Map([
  ["editbusinesssettings", "editbusinesssetting"]
]);

const buildLegacyFbPairs = (featureRows, bpermissionRows) => {
  const bpermissionByName = new Map(
    bpermissionRows
      .filter((row) => LEGACY_BPERMISSION_NAMES.some((name) => normalizeName(name) === normalizeName(row.name)))
      .map((row) => [normalizeName(row.name), Number(row.id)])
  );

  const pairs = [];

  for (const feature of featureRows) {
    const featureName = normalizeName(feature.name);
    const candidates = [featureName];
    const alias = BPERMISSION_NAME_ALIASES.get(featureName);
    if (alias) {
      candidates.push(alias);
    }

    const bpermissionId = candidates.map((name) => bpermissionByName.get(name)).find(Boolean);
    if (!bpermissionId) {
      continue;
    }

    pairs.push({
      fpermission_id: Number(feature.id),
      bpermission_id: Number(bpermissionId)
    });
  }

  return pairs;
};

/** @type {import('sequelize-cli').Migration} */
export default {
  async up() {
    // Disabled — production seeder builds fbpermissions + rolefpermissions.
  },

  async _legacyUpDisabled(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const [roles] = await queryInterface.sequelize.query("SELECT id FROM role WHERE id = 1", {
        transaction
      });

      if (!roles.length) {
        throw new Error("role_id 1 not found");
      }

      const [featureRows] = await queryInterface.sequelize.query(
        "SELECT id, name FROM fpermissions ORDER BY id ASC",
        { transaction }
      );
      const [bpermissionRows] = await queryInterface.sequelize.query(
        "SELECT id, name FROM bpermissions ORDER BY id ASC",
        { transaction }
      );
      const [existingFbRows] = await queryInterface.sequelize.query(
        "SELECT fpermission_id, bpermission_id FROM fbpermissions",
        { transaction }
      );
      const [existingRoleFeatureRows] = await queryInterface.sequelize.query(
        "SELECT fpermissions_id FROM rolefpermissions WHERE role_id = 1",
        { transaction }
      );

      const legacyFeatureNameSet = new Set(LEGACY_FPERMISSION_NAMES.map(normalizeName));
      const legacyFeatureRows = featureRows.filter((row) => legacyFeatureNameSet.has(normalizeName(row.name)));

      const existingFbKeys = new Set(
        existingFbRows.map((row) => `${Number(row.fpermission_id)}:${Number(row.bpermission_id)}`)
      );
      const fbRowsToInsert = buildLegacyFbPairs(legacyFeatureRows, bpermissionRows)
        .filter((row) => !existingFbKeys.has(`${row.fpermission_id}:${row.bpermission_id}`))
        .map((row) => ({
          ...row,
          createdat: new Date(),
          lastmodifiedat: null,
          createdby: 1,
          lastmodifiedby: null
        }));

      if (fbRowsToInsert.length) {
        await queryInterface.bulkInsert("fbpermissions", fbRowsToInsert, { transaction });
      }

      const existingRoleFeatureIds = new Set(
        existingRoleFeatureRows.map((row) => Number(row.fpermissions_id))
      );
      const roleFeatureRowsToInsert = legacyFeatureRows
        .filter((row) => !existingRoleFeatureIds.has(Number(row.id)))
        .map((row) => ({
          role_id: 1,
          fpermissions_id: Number(row.id),
          createdat: new Date(),
          lastmodifiedat: null,
          createdby: 1,
          lastmodifiedby: null
        }));

      if (roleFeatureRowsToInsert.length) {
        await queryInterface.bulkInsert("rolefpermissions", roleFeatureRowsToInsert, {
          transaction
        });
      }
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const [featureRows] = await queryInterface.sequelize.query(
        "SELECT id, name FROM fpermissions ORDER BY id ASC",
        { transaction }
      );
      const [bpermissionRows] = await queryInterface.sequelize.query(
        "SELECT id, name FROM bpermissions ORDER BY id ASC",
        { transaction }
      );

      const legacyFeatureNameSet = new Set(LEGACY_FPERMISSION_NAMES.map(normalizeName));
      const legacyFeatureRows = featureRows.filter((row) => legacyFeatureNameSet.has(normalizeName(row.name)));
      const legacyFbPairs = buildLegacyFbPairs(legacyFeatureRows, bpermissionRows);

      if (legacyFbPairs.length) {
        await queryInterface.bulkDelete(
          "fbpermissions",
          {
            [Sequelize.Op.or]: legacyFbPairs.map((row) => ({
              fpermission_id: row.fpermission_id,
              bpermission_id: row.bpermission_id
            }))
          },
          { transaction }
        );
      }

      if (legacyFeatureRows.length) {
        await queryInterface.bulkDelete(
          "rolefpermissions",
          {
            role_id: 1,
            fpermissions_id: {
              [Sequelize.Op.in]: legacyFeatureRows.map((row) => Number(row.id))
            }
          },
          { transaction }
        );
      }
    });
  }
};
