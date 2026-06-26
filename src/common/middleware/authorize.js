import { Role, RoleFPermission, FPermission, FBPermission, BPermission } from "../../models/index.js";
import { AppError } from "../errors/AppError.js";
import { ERROR_CODES } from "../errors/errorCodes.js";
import { ROLE_NAMES } from "../constants/roles.js";

const loadRoleFeatureIds = async (roleId) => {
  const rows = await RoleFPermission.findAll({
    where: { role_id: roleId },
    attributes: ["fpermissions_id"]
  });
  return new Set(rows.map((row) => Number(row.fpermissions_id)));
};

const walkParentChain = async (fpermission) => {
  const chain = [fpermission];
  let current = fpermission;
  while (current?.parent_id) {
    const parent = await FPermission.findByPk(current.parent_id, {
      attributes: ["id", "name", "parent_id", "status"]
    });
    if (!parent || !parent.status) {
      break;
    }
    chain.push(parent);
    current = parent;
  }
  return chain;
};

const isUnderModule = async (actionFeature, moduleFeature) => {
  if (!actionFeature || !moduleFeature) {
    return false;
  }
  if (actionFeature.id === moduleFeature.id) {
    return true;
  }
  const chain = await walkParentChain(actionFeature);
  return chain.some((fp) => fp.id === moduleFeature.id);
};

/**
 * Module-level grants (e.g. Reports → Report) apply only when the resolved action
 * is the module itself. Child action fpermissions (e.g. Viewrole under Role) require
 * the specific action row in rolefpermissions — parent module alone is not enough.
 */
export const roleHasFeatureAccess = (assignedFeatureIds, moduleFeature, actionFeature) => {
  if (actionFeature && actionFeature.id !== moduleFeature.id) {
    return assignedFeatureIds.has(actionFeature.id);
  }
  return assignedFeatureIds.has(moduleFeature.id);
};

const resolveFeatureBusinessLink = async (moduleFeature, bpermission, businessPermission) => {
  const directLink = await FBPermission.findOne({
    where: {
      fpermission_id: moduleFeature.id,
      bpermission_id: bpermission.id
    }
  });
  if (directLink) {
    return { link: directLink, actionFeature: moduleFeature };
  }

  const actionFeature = await FPermission.findOne({
    where: { name: businessPermission, status: true }
  });
  if (!actionFeature) {
    return { link: null, actionFeature: null };
  }

  if (!(await isUnderModule(actionFeature, moduleFeature))) {
    return { link: null, actionFeature };
  }

  const actionLink = await FBPermission.findOne({
    where: {
      fpermission_id: actionFeature.id,
      bpermission_id: bpermission.id
    }
  });

  return { link: actionLink, actionFeature };
};

/**
 * RBAC: role → feature (rolefpermissions) + valid action (fbpermissions).
 *
 * - `feature`: module/menu fpermission (e.g. "Users", "Reports")
 * - `businessPermission`: bpermission action name (e.g. "Viewuser", "Report")
 *
 * Action-level fpermissions (e.g. Viewrole under Role) must be assigned explicitly
 * in rolefpermissions. Parent module assignment alone does not grant child actions,
 * except when fbpermissions links the action directly on the module (e.g. Reports → Report).
 */
export const authorize = ({ feature, businessPermission }) => {
  return async (req, _res, next) => {
    try {
      const { role_id } = req.auth;
      const role = await Role.findByPk(role_id);

      if (!role) {
        throw new AppError({
          statusCode: 403,
          code: ERROR_CODES.FORBIDDEN,
          message: "Role not found"
        });
      }

      if (role.issuperadmin || role.name === ROLE_NAMES.SUPERADMIN) {
        return next();
      }

      const moduleFeature = await FPermission.findOne({
        where: { name: feature, status: true }
      });
      if (!moduleFeature) {
        throw new AppError({
          statusCode: 403,
          code: ERROR_CODES.FORBIDDEN,
          message: `Feature permission '${feature}' not found`
        });
      }

      const bpermission = await BPermission.findOne({
        where: { name: businessPermission, status: true }
      });
      if (!bpermission) {
        throw new AppError({
          statusCode: 403,
          code: ERROR_CODES.FORBIDDEN,
          message: "Business permission not found"
        });
      }

      const { link, actionFeature } = await resolveFeatureBusinessLink(
        moduleFeature,
        bpermission,
        businessPermission
      );

      if (!link) {
        throw new AppError({
          statusCode: 403,
          code: ERROR_CODES.FORBIDDEN,
          message: "Business permission not allowed for feature"
        });
      }

      const assignedFeatureIds = await loadRoleFeatureIds(role_id);
      if (!roleHasFeatureAccess(assignedFeatureIds, moduleFeature, actionFeature)) {
        throw new AppError({
          statusCode: 403,
          code: ERROR_CODES.FORBIDDEN,
          message: "Feature permission not assigned to role"
        });
      }

      return next();
    } catch (error) {
      return next(error);
    }
  };
};
