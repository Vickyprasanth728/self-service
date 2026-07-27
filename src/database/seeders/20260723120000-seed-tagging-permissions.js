"use strict";

/**
 * Ensures Tagging / Viewtagging / Writetagging exist on the primary DB
 * so GET /api/v1/uid/:uid authorize() can resolve without affecting other modules.
 *
 * @type {import("sequelize-cli").Migration}
 */
export default {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;
    const now = new Date();

    const ensureBPermission = async (name) => {
      const [rows] = await sequelize.query(
        "SELECT id FROM bpermissions WHERE name = :name LIMIT 1",
        { replacements: { name } }
      );
      if (rows[0]?.id) {
        return Number(rows[0].id);
      }
      await queryInterface.bulkInsert("bpermissions", [
        { name, status: true, createdat: now }
      ]);
      const [created] = await sequelize.query(
        "SELECT id FROM bpermissions WHERE name = :name LIMIT 1",
        { replacements: { name } }
      );
      return Number(created[0].id);
    };

    const ensureFPermission = async (name, parentId = null) => {
      const [rows] = await sequelize.query(
        parentId == null
          ? "SELECT id FROM fpermissions WHERE name = :name AND parent_id IS NULL LIMIT 1"
          : "SELECT id FROM fpermissions WHERE name = :name AND parent_id = :parentId LIMIT 1",
        { replacements: { name, parentId } }
      );
      if (rows[0]?.id) {
        return Number(rows[0].id);
      }
      await queryInterface.bulkInsert("fpermissions", [
        {
          name,
          parent_id: parentId,
          status: true,
          createdat: now
        }
      ]);
      const [created] = await sequelize.query(
        parentId == null
          ? "SELECT id FROM fpermissions WHERE name = :name AND parent_id IS NULL LIMIT 1"
          : "SELECT id FROM fpermissions WHERE name = :name AND parent_id = :parentId LIMIT 1",
        { replacements: { name, parentId } }
      );
      return Number(created[0].id);
    };

    const ensureFbLink = async (fpermissionId, bpermissionId) => {
      const [rows] = await sequelize.query(
        `SELECT id FROM fbpermissions
         WHERE fpermission_id = :fpermissionId AND bpermission_id = :bpermissionId
         LIMIT 1`,
        { replacements: { fpermissionId, bpermissionId } }
      );
      if (rows[0]?.id) {
        return;
      }
      await queryInterface.bulkInsert("fbpermissions", [
        {
          fpermission_id: fpermissionId,
          bpermission_id: bpermissionId,
          createdat: now
        }
      ]);
    };

    const viewBpId = await ensureBPermission("Viewtagging");
    const writeBpId = await ensureBPermission("Writetagging");
    const taggingFpId = await ensureFPermission("Tagging", null);
    const viewFpId = await ensureFPermission("Viewtagging", taggingFpId);
    const writeFpId = await ensureFPermission("Writetagging", taggingFpId);

    await ensureFbLink(taggingFpId, viewBpId);
    await ensureFbLink(viewFpId, viewBpId);
    await ensureFbLink(writeFpId, writeBpId);

    const [superRoles] = await sequelize.query(
      `SELECT id FROM role
       WHERE status = 1 AND (issuperadmin = 1 OR name = 'Superadmin')`
    );

    for (const role of superRoles) {
      for (const fpermissionId of [taggingFpId, viewFpId, writeFpId]) {
        const [existing] = await sequelize.query(
          `SELECT id FROM rolefpermissions
           WHERE role_id = :roleId AND fpermissions_id = :fpermissionId
           LIMIT 1`,
          { replacements: { roleId: role.id, fpermissionId } }
        );
        if (existing[0]?.id) {
          continue;
        }
        await queryInterface.bulkInsert("rolefpermissions", [
          {
            role_id: role.id,
            fpermissions_id: fpermissionId,
            createdat: now
          }
        ]);
      }
    }
  },

  async down() {
    // Keep permissions — safe no-op (other environments may already rely on them).
  }
};
