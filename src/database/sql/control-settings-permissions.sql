-- Control Settings API permissions (direct children of Control Settings)
-- Names match src/common/constants/permissions.js → CONTROL_SETTINGS

INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT 'control-settings.business-settings.view', cs.id, 1, 1, NOW()
FROM fpermissions cs WHERE cs.name = 'Control Settings'
AND NOT EXISTS (SELECT 1 FROM fpermissions WHERE name = 'control-settings.business-settings.view');

INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT 'control-settings.business-settings.edit', cs.id, 1, 1, NOW()
FROM fpermissions cs WHERE cs.name = 'Control Settings'
AND NOT EXISTS (SELECT 1 FROM fpermissions WHERE name = 'control-settings.business-settings.edit');

INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT 'control-settings.sidebar.view', cs.id, 1, 1, NOW()
FROM fpermissions cs WHERE cs.name = 'Control Settings'
AND NOT EXISTS (SELECT 1 FROM fpermissions WHERE name = 'control-settings.sidebar.view');

INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT 'control-settings.screen.view', cs.id, 1, 1, NOW()
FROM fpermissions cs WHERE cs.name = 'Control Settings'
AND NOT EXISTS (SELECT 1 FROM fpermissions WHERE name = 'control-settings.screen.view');

INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT 'control-settings.screen.edit', cs.id, 1, 1, NOW()
FROM fpermissions cs WHERE cs.name = 'Control Settings'
AND NOT EXISTS (SELECT 1 FROM fpermissions WHERE name = 'control-settings.screen.edit');

INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT 'control-settings.flow.view', cs.id, 1, 1, NOW()
FROM fpermissions cs WHERE cs.name = 'Control Settings'
AND NOT EXISTS (SELECT 1 FROM fpermissions WHERE name = 'control-settings.flow.view');

INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT 'control-settings.flow.edit', cs.id, 1, 1, NOW()
FROM fpermissions cs WHERE cs.name = 'Control Settings'
AND NOT EXISTS (SELECT 1 FROM fpermissions WHERE name = 'control-settings.flow.edit');

INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT 'control-settings.permissions.view', cs.id, 1, 1, NOW()
FROM fpermissions cs WHERE cs.name = 'Control Settings'
AND NOT EXISTS (SELECT 1 FROM fpermissions WHERE name = 'control-settings.permissions.view');

INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT 'control-settings.institute-error-map.view', cs.id, 1, 1, NOW()
FROM fpermissions cs WHERE cs.name = 'Control Settings'
AND NOT EXISTS (SELECT 1 FROM fpermissions WHERE name = 'control-settings.institute-error-map.view');

INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT 'control-settings.institute-error-map.edit', cs.id, 1, 1, NOW()
FROM fpermissions cs WHERE cs.name = 'Control Settings'
AND NOT EXISTS (SELECT 1 FROM fpermissions WHERE name = 'control-settings.institute-error-map.edit');

INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT 'control-settings.institute-sidebar-settings.view', cs.id, 1, 1, NOW()
FROM fpermissions cs WHERE cs.name = 'Control Settings'
AND NOT EXISTS (SELECT 1 FROM fpermissions WHERE name = 'control-settings.institute-sidebar-settings.view');

INSERT INTO fpermissions (name, parent_id, status, createdby, createdat)
SELECT 'control-settings.institute-sidebar-settings.edit', cs.id, 1, 1, NOW()
FROM fpermissions cs WHERE cs.name = 'Control Settings'
AND NOT EXISTS (SELECT 1 FROM fpermissions WHERE name = 'control-settings.institute-sidebar-settings.edit');

INSERT INTO bpermissions (name, status, createdby, createdat)
SELECT v.name, 1, 1, NOW()
FROM (
  SELECT 'control-settings.business-settings.view' AS name UNION ALL
  SELECT 'control-settings.business-settings.edit' UNION ALL
  SELECT 'control-settings.sidebar.view' UNION ALL
  SELECT 'control-settings.screen.view' UNION ALL
  SELECT 'control-settings.screen.edit' UNION ALL
  SELECT 'control-settings.flow.view' UNION ALL
  SELECT 'control-settings.flow.edit' UNION ALL
  SELECT 'control-settings.permissions.view' UNION ALL
  SELECT 'control-settings.institute-error-map.view' UNION ALL
  SELECT 'control-settings.institute-error-map.edit' UNION ALL
  SELECT 'control-settings.institute-sidebar-settings.view' UNION ALL
  SELECT 'control-settings.institute-sidebar-settings.edit'
) v
WHERE NOT EXISTS (SELECT 1 FROM bpermissions b WHERE b.name = v.name);

INSERT INTO fbpermissions (fpermission_id, bpermission_id, createdby, createdat)
SELECT fp.id, bp.id, 1, NOW()
FROM fpermissions fp
INNER JOIN bpermissions bp ON bp.name = fp.name
WHERE fp.name LIKE 'control-settings.%'
AND NOT EXISTS (
  SELECT 1 FROM fbpermissions fb
  WHERE fb.fpermission_id = fp.id AND fb.bpermission_id = bp.id
);

INSERT INTO rolefpermissions (role_id, fpermissions_id, createdby, createdat)
SELECT 1, fp.id, 1, NOW()
FROM fpermissions fp
WHERE fp.name LIKE 'control-settings.%'
AND NOT EXISTS (
  SELECT 1 FROM rolefpermissions rf
  WHERE rf.role_id = 1 AND rf.fpermissions_id = fp.id
);
