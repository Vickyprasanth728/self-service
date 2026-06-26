/** Sync MySQL AUTO_INCREMENT to MAX(id) + 1 after seeding. */
export const syncTableAutoIncrement = async (sequelize, tableName, transaction) => {
  const [[row]] = await sequelize.query(`SELECT COALESCE(MAX(id), 0) + 1 AS nextId FROM \`${tableName}\``, {
    transaction
  });
  const nextId = Number(row.nextId) || 1;
  await sequelize.query(`ALTER TABLE \`${tableName}\` AUTO_INCREMENT = ${nextId}`, {
    transaction
  });
  return nextId;
};

/** True when production seed already applied (Manage=1, Viewuser bperm=1, sidebar from 1). */
export const isProductionPermissionLayout = async (sequelize, transaction = null) => {
  const opts = transaction ? { transaction } : {};
  const [[row]] = await sequelize.query(
    `SELECT
      (SELECT id FROM fpermissions WHERE name = 'Manage' LIMIT 1) AS manageFp,
      (SELECT id FROM bpermissions WHERE name = 'Viewuser' LIMIT 1) AS viewuserBp,
      (SELECT MIN(id) FROM sidebar) AS minSidebar`,
    opts
  );
  if (!row?.manageFp || !row?.viewuserBp) {
    return false;
  }
  if (Number(row.manageFp) !== 1 || Number(row.viewuserBp) !== 1) {
    return false;
  }
  if (row.minSidebar != null && Number(row.minSidebar) !== 1) {
    return false;
  }
  return true;
};

/** Clear RBAC tables and reset ids to start from 1. */
export const wipePermissionTables = async (sequelize, transaction) => {
  await sequelize.query("DELETE FROM rolefpermissions", { transaction });
  await sequelize.query("DELETE FROM fbpermissions", { transaction });
  await sequelize.query("DELETE FROM sidebar", { transaction });
  await sequelize.query("DELETE FROM fpermissions", { transaction });
  await sequelize.query("DELETE FROM bpermissions", { transaction });
  await sequelize.query("ALTER TABLE bpermissions AUTO_INCREMENT = 1", { transaction });
  await sequelize.query("ALTER TABLE fpermissions AUTO_INCREMENT = 1", { transaction });
  await sequelize.query("ALTER TABLE sidebar AUTO_INCREMENT = 1", { transaction });
};

/** Remove legacy generic RBAC rows if present from old seeds. */
export const removeLegacyGenericPermissions = async (queryInterface, sequelize, transaction) => {
  await sequelize.query(
    `DELETE rf FROM rolefpermissions rf
     INNER JOIN fpermissions fp ON fp.id = rf.fpermissions_id
     WHERE fp.name IN ('MASTER_CONFIGURATION', 'RUNTIME_TRANSACTIONS')`,
    { transaction }
  );
  await sequelize.query(
    `DELETE fb FROM fbpermissions fb
     INNER JOIN fpermissions fp ON fp.id = fb.fpermission_id
     WHERE fp.name IN ('MASTER_CONFIGURATION', 'RUNTIME_TRANSACTIONS')`,
    { transaction }
  );
  await sequelize.query(
    "DELETE FROM fpermissions WHERE name IN ('MASTER_CONFIGURATION', 'RUNTIME_TRANSACTIONS')",
    { transaction }
  );
  await sequelize.query(
    `DELETE rf FROM rolefpermissions rf
     INNER JOIN fbpermissions fb ON fb.fpermission_id = rf.fpermissions_id
     INNER JOIN bpermissions bp ON bp.id = fb.bpermission_id
     WHERE bp.name IN ('CREATE', 'UPDATE', 'DELETE', 'VIEW')`,
    { transaction }
  );
  await sequelize.query(
    `DELETE fb FROM fbpermissions fb
     INNER JOIN bpermissions bp ON bp.id = fb.bpermission_id
     WHERE bp.name IN ('CREATE', 'UPDATE', 'DELETE', 'VIEW')`,
    { transaction }
  );
  await queryInterface.bulkDelete(
    "bpermissions",
    { name: ["CREATE", "UPDATE", "DELETE", "VIEW"] },
    { transaction }
  );
};
