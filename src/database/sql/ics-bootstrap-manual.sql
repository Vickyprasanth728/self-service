-- =============================================================================
-- ICS manual bootstrap (permissions + sidebar)
-- =============================================================================
-- Prefer automated setup:
--   npm run db:setup
--
-- Use this file only if you run SQL manually in MySQL Workbench / CLI.
-- Prerequisites:
--   1. Tables must exist  →  npm run db:migrate
--   2. Empty permission tables OR fresh DB after db:reset
--   3. Core user/institute optional — npm run db:seed runs JS seeders instead
-- =============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- ─── Role ───────────────────────────────────────────────────────────────────
INSERT INTO role (name, issuperadmin, status, createdby, createdat)
SELECT 'Superadmin', 1, 1, 1, NOW()
FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM role WHERE name = 'Superadmin');

-- ─── Business permissions (action-level) ───────────────────────────────────
INSERT INTO bpermissions (name, status, createdby, createdat)
SELECT v.name, 1, 1, NOW()
FROM (
  SELECT 'Viewuser' AS name UNION ALL SELECT 'Addfpermissions' UNION ALL SELECT 'Viewfpermissions'
  UNION ALL SELECT 'Editfpermissions' UNION ALL SELECT 'Deletefpermissions'
  UNION ALL SELECT 'Addbpermissions' UNION ALL SELECT 'Viewbpermissions' UNION ALL SELECT 'Editbpermissions'
  UNION ALL SELECT 'Deletebpermissions' UNION ALL SELECT 'Updaterole' UNION ALL SELECT 'Viewrole'
  UNION ALL SELECT 'Addrole' UNION ALL SELECT 'Deleterole' UNION ALL SELECT 'Editinstitutes'
  UNION ALL SELECT 'Deleteinstitutes' UNION ALL SELECT 'Addinstitutes' UNION ALL SELECT 'Viewterminal'
  UNION ALL SELECT 'Addterminal' UNION ALL SELECT 'Editterminal' UNION ALL SELECT 'Deleteterminal'
  UNION ALL SELECT 'Viewsidebar' UNION ALL SELECT 'Addsidebar' UNION ALL SELECT 'Editsidebar'
  UNION ALL SELECT 'Deletesidebar' UNION ALL SELECT 'Viewbusinesssettings' UNION ALL SELECT 'Addbusinesssettings'
  UNION ALL SELECT 'Editbusinesssetting' UNION ALL SELECT 'Deletebusinesssettings'
  UNION ALL SELECT 'Viewerrordetail' UNION ALL SELECT 'Editerrordetail' UNION ALL SELECT 'Deleteerrordetail'
  UNION ALL SELECT 'Adderrordetail' UNION ALL SELECT 'Updatefpermission'
  UNION ALL SELECT 'Viewinstitutesidebarsettings' UNION ALL SELECT 'Editinstitutesidebarsettings'
  UNION ALL SELECT 'Deleteinstitutesidebarsettings' UNION ALL SELECT 'Viewscreenconfig'
  UNION ALL SELECT 'Editscreenconfig' UNION ALL SELECT 'Deletescreenconfig' UNION ALL SELECT 'Viewflowconfig'
  UNION ALL SELECT 'Editflowconfig' UNION ALL SELECT 'Deleteflowconfig' UNION ALL SELECT 'Viewinstituteerrormap'
  UNION ALL SELECT 'Editinstituteerrormap' UNION ALL SELECT 'Deleteinstituteerrormap' UNION ALL SELECT 'Addinstituteerrormap'
  UNION ALL SELECT 'Addflowconfig' UNION ALL SELECT 'Addscreenconfig' UNION ALL SELECT 'Addinstitutesidebarsettings'
  UNION ALL SELECT 'Updateinstitutesidebarsettings' UNION ALL SELECT 'Updateinstituteerrormap'
  UNION ALL SELECT 'Updatebusinesssettings' UNION ALL SELECT 'Updateinstitutesidebar' UNION ALL SELECT 'Viewinstitutes'
  UNION ALL SELECT 'Adduser' UNION ALL SELECT 'Edituser' UNION ALL SELECT 'Deleteuser' UNION ALL SELECT 'Updateuser'
  UNION ALL SELECT 'Addbusinesssetting' UNION ALL SELECT 'Viewdashboard' UNION ALL SELECT 'Report'
  UNION ALL SELECT 'Viewbookdetails' UNION ALL SELECT 'Viewjsonsettings' UNION ALL SELECT 'Editjsonsettings'
  UNION ALL SELECT 'Updatejsonsettings' UNION ALL SELECT 'Viewcenter'
) AS v
WHERE NOT EXISTS (SELECT 1 FROM bpermissions b WHERE LOWER(b.name) = LOWER(v.name));

-- ─── Parent feature permissions ──────────────────────────────────────────────
INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT v.name, NULL, 1, 1, NOW()
FROM (
  SELECT 'Manage' AS name UNION ALL SELECT 'Institutesidebarsettings' UNION ALL SELECT 'Screenconfig'
  UNION ALL SELECT 'Addflowconfig' UNION ALL SELECT 'Viewflowconfig' UNION ALL SELECT 'Editflowconfig'
  UNION ALL SELECT 'Deleteflowconfig' UNION ALL SELECT 'Addinstituteerrormap' UNION ALL SELECT 'Viewinstituteerrormap'
  UNION ALL SELECT 'Editinstituteerrormap' UNION ALL SELECT 'Deleteinstituteerrormap' UNION ALL SELECT 'Updateinstituteerrormap'
  UNION ALL SELECT 'Error Detail' UNION ALL SELECT 'Control Settings' UNION ALL SELECT 'Issue' UNION ALL SELECT 'Return'
  UNION ALL SELECT 'Renew' UNION ALL SELECT 'Accounts' UNION ALL SELECT 'Dashboard' UNION ALL SELECT 'Flow'
  UNION ALL SELECT 'Book Details'
) AS v
WHERE NOT EXISTS (SELECT 1 FROM fpermissions f WHERE LOWER(f.name) = LOWER(v.name));

-- ─── Manage children ─────────────────────────────────────────────────────────
INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT v.name, p.id, 1, 1, NOW()
FROM (
  SELECT 'Users' AS name, 'Manage' AS parent UNION ALL
  SELECT 'Role', 'Manage' UNION ALL SELECT 'Permission', 'Manage' UNION ALL SELECT 'Bpermission', 'Manage' UNION ALL
  SELECT 'Institutes', 'Manage' UNION ALL SELECT 'Terminal', 'Manage' UNION ALL SELECT 'Sidebar', 'Manage' UNION ALL
  SELECT 'Business Settings', 'Manage' UNION ALL SELECT 'Default Settings', 'Manage' UNION ALL SELECT 'Json Settings', 'Manage'
) AS v
INNER JOIN fpermissions p ON LOWER(p.name) = LOWER(v.parent)
WHERE NOT EXISTS (SELECT 1 FROM fpermissions f WHERE LOWER(f.name) = LOWER(v.name));

-- ─── Action-level feature permissions ───────────────────────────────────────
INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT v.name, p.id, 1, 1, NOW()
FROM (
  SELECT 'Addfpermissions' AS name, 'Permission' AS parent UNION ALL
  SELECT 'Viewfpermissions', 'Permission' UNION ALL SELECT 'Editfpermissions', 'Permission' UNION ALL
  SELECT 'Deletefpermissions', 'Permission' UNION ALL SELECT 'Updatefpermission', 'Permission' UNION ALL
  SELECT 'Addbpermissions', 'Bpermission' UNION ALL SELECT 'Viewbpermissions', 'Bpermission' UNION ALL
  SELECT 'Editbpermissions', 'Bpermission' UNION ALL SELECT 'Deletebpermissions', 'Bpermission' UNION ALL
  SELECT 'Addrole', 'Role' UNION ALL SELECT 'Viewrole', 'Role' UNION ALL SELECT 'Updaterole', 'Role' UNION ALL
  SELECT 'Deleterole', 'Role' UNION ALL SELECT 'Adduser', 'Users' UNION ALL SELECT 'Viewuser', 'Users' UNION ALL
  SELECT 'Edituser', 'Users' UNION ALL SELECT 'Deleteuser', 'Users' UNION ALL SELECT 'Updateuser', 'Users' UNION ALL
  SELECT 'Addinstitutes', 'Institutes' UNION ALL SELECT 'Viewinstitutes', 'Institutes' UNION ALL
  SELECT 'Editinstitutes', 'Institutes' UNION ALL SELECT 'Deleteinstitutes', 'Institutes' UNION ALL
  SELECT 'Addterminal', 'Terminal' UNION ALL SELECT 'Viewterminal', 'Terminal' UNION ALL
  SELECT 'Editterminal', 'Terminal' UNION ALL SELECT 'Deleteterminal', 'Terminal' UNION ALL
  SELECT 'Addsidebar', 'Sidebar' UNION ALL SELECT 'Viewsidebar', 'Sidebar' UNION ALL
  SELECT 'Editsidebar', 'Sidebar' UNION ALL SELECT 'Deletesidebar', 'Sidebar' UNION ALL
  SELECT 'Viewjsonsettings', 'Json Settings' UNION ALL SELECT 'Editjsonsettings', 'Json Settings' UNION ALL
  SELECT 'Updatejsonsettings', 'Json Settings'
) AS v
INNER JOIN fpermissions p ON LOWER(p.name) = LOWER(v.parent)
WHERE NOT EXISTS (SELECT 1 FROM fpermissions f WHERE LOWER(f.name) = LOWER(v.name));

-- ─── Link feature ↔ business permission (name match) ─────────────────────────
INSERT INTO fbpermissions (fpermission_id, bpermission_id, createdby, createdat)
SELECT fp.id, bp.id, 1, NOW()
FROM fpermissions fp
INNER JOIN bpermissions bp ON LOWER(fp.name) = LOWER(bp.name)
WHERE NOT EXISTS (
  SELECT 1 FROM fbpermissions x
  WHERE x.fpermission_id = fp.id AND x.bpermission_id = bp.id
);

-- Runtime modules: business action differs from feature name (same pattern as Reports → Report)
INSERT INTO fbpermissions (fpermission_id, bpermission_id, createdby, createdat)
SELECT fp.id, bp.id, 1, NOW()
FROM fpermissions fp
INNER JOIN bpermissions bp ON bp.name IN ('Viewdashboard', 'Viewbookdetails')
WHERE fp.name IN ('Issue', 'Book Details')
  AND (
    (fp.name = 'Issue' AND bp.name = 'Viewdashboard')
    OR (fp.name = 'Book Details' AND bp.name = 'Viewbookdetails')
  )
  AND NOT EXISTS (
    SELECT 1 FROM fbpermissions x
    WHERE x.fpermission_id = fp.id AND x.bpermission_id = bp.id
  );

-- ─── Superadmin gets all features ────────────────────────────────────────────
INSERT INTO rolefpermissions (role_id, fpermissions_id, createdby, createdat)
SELECT r.id, fp.id, 1, NOW()
FROM role r
CROSS JOIN fpermissions fp
WHERE r.name = 'Superadmin'
  AND NOT EXISTS (
    SELECT 1 FROM rolefpermissions rf
    WHERE rf.role_id = r.id AND rf.fpermissions_id = fp.id
  );

-- ─── Sidebar: root menus ─────────────────────────────────────────────────────
INSERT INTO sidebar (name, icon, navigationtype, flow, route, value, parent_id, fpermissions_id, status, createdby, createdat)
SELECT v.name, v.icon, v.navigationtype, v.flow, v.route, v.value, NULL, fp.id, 1, 1, NOW()
FROM (
  SELECT 'Manage' AS name, 'manage1' AS icon, 'group' AS navigationtype, NULL AS flow, NULL AS route, 'Manage' AS value, 'Manage' AS fp
  UNION ALL SELECT 'Dashboard', 'dashboard1', 'route', NULL, '/dashboard', 'Dashboard', 'Dashboard'
  UNION ALL SELECT 'Issue', 'issue1', 'flow', 'issue', NULL, 'Issue', 'Issue'
  UNION ALL SELECT 'Return', 'return1', 'flow', 'return', NULL, 'Return', 'Return'
  UNION ALL SELECT 'Renew', 'renew1', 'route', NULL, '/renew', 'Renew', 'Renew'
  UNION ALL SELECT 'Accounts', 'accounts1', 'flow', 'accounts', NULL, 'Accounts', 'Accounts'
) AS v
INNER JOIN fpermissions fp ON LOWER(fp.name) = LOWER(v.fp)
WHERE NOT EXISTS (SELECT 1 FROM sidebar s WHERE LOWER(s.name) = LOWER(v.name) AND s.parent_id IS NULL);

-- ─── Sidebar: Manage children ────────────────────────────────────────────────
INSERT INTO sidebar (name, icon, navigationtype, flow, route, value, parent_id, fpermissions_id, status, createdby, createdat)
SELECT v.name, v.icon, v.navigationtype, v.flow, v.route, v.value, parent.id, fp.id, 1, 1, NOW()
FROM (
  SELECT 'Users' AS name, 'user1' AS icon, 'route' AS navigationtype, NULL AS flow, '/manage/user' AS route, 'Users' AS value, 'Users' AS fp
  UNION ALL SELECT 'Roles', 'role1', 'route', NULL, '/manage/role', 'Roles', 'Role'
  UNION ALL SELECT 'Institute', 'Institute1', 'route', NULL, '/manage/institute', 'Institute', 'Institutes'
  UNION ALL SELECT 'Permissions', 'Permissions1', 'route', NULL, '/manage/fpermissions', 'Permissions', 'Permission'
  UNION ALL SELECT 'Bpermissions', 'BPermissions1', 'route', NULL, '/manage/bpermissions', 'Bpermissions', 'Bpermission'
  UNION ALL SELECT 'Terminal', 'terminal1', 'route', NULL, '/manage/terminal', 'Terminal', 'Terminal'
  UNION ALL SELECT 'Control Settings', 'control settings1', 'route', NULL, '/control-settings', 'Control Settings', 'Control Settings'
  UNION ALL SELECT 'Book Details', 'book-details', 'route', NULL, '/book-details', 'Book Details', 'Book Details'
) AS v
INNER JOIN sidebar parent ON parent.name = 'Manage'
INNER JOIN fpermissions fp ON LOWER(fp.name) = LOWER(v.fp)
WHERE NOT EXISTS (
  SELECT 1 FROM sidebar s WHERE LOWER(s.name) = LOWER(v.name) AND s.parent_id = parent.id
);

-- ─── Sidebar: Default Settings group + children ──────────────────────────────
INSERT INTO sidebar (name, icon, navigationtype, flow, route, value, parent_id, fpermissions_id, status, createdby, createdat)
SELECT 'Default Settings', 'default settings', 'group', NULL, NULL, 'Default Settings', manage.id, fp.id, 1, 1, NOW()
FROM sidebar manage
INNER JOIN fpermissions fp ON fp.name = 'Default Settings'
WHERE manage.name = 'Manage'
  AND NOT EXISTS (SELECT 1 FROM sidebar s WHERE s.name = 'Default Settings');

INSERT INTO sidebar (name, icon, navigationtype, flow, route, value, parent_id, fpermissions_id, status, createdby, createdat)
SELECT v.name, v.icon, v.navigationtype, v.flow, v.route, v.value, parent.id, fp.id, 1, 1, NOW()
FROM (
  SELECT 'Sidebar' AS name, 'sidebar1' AS icon, 'route' AS navigationtype, NULL AS flow, '/manage/sidebar' AS route, 'Sidebar' AS value, 'Sidebar' AS fp
  UNION ALL SELECT 'Error Detail', 'Error detail1', 'route', NULL, '/manage/errordetail', 'Error Detail', 'Error Detail'
  UNION ALL SELECT 'Business Settings', 'business settings1', 'route', NULL, '/manage/businesssettings', 'Business Settings', 'Business Settings'
  UNION ALL SELECT 'Json Settings', 'json settings', 'route', NULL, '/manage/jsonsettings', 'JSON Settings', 'Json Settings'
) AS v
INNER JOIN sidebar parent ON parent.name = 'Default Settings'
INNER JOIN fpermissions fp ON LOWER(fp.name) = LOWER(v.fp)
WHERE NOT EXISTS (
  SELECT 1 FROM sidebar s WHERE LOWER(s.name) = LOWER(v.name) AND s.parent_id = parent.id
);

SET FOREIGN_KEY_CHECKS = 1;

-- After this SQL, also run (if not using npm run db:seed):
--   Institute + superadmin user → core seeder or manual INSERT
--   Reports → npm run db:seed:reports
