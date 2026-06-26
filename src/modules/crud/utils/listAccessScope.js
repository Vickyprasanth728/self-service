import { Op } from "sequelize";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { ROLE_NAMES } from "../../../common/constants/roles.js";
import { Role, UsersInstituteMap } from "../../../models/index.js";

export const isSuperAdminRole = (role) =>
  Boolean(role?.issuperadmin || role?.name === ROLE_NAMES.SUPERADMIN);

export const isAdminRoleName = (role) =>
  String(role?.name ?? "").trim().toLowerCase() === ROLE_NAMES.ADMIN.toLowerCase();

/** Superadmin → all; Admin role name → scoped admin list; everyone else → own record only. */
export const resolveListAccessMode = (role) => {
  if (isSuperAdminRole(role)) {
    return "all";
  }
  if (isAdminRoleName(role)) {
    return "admin";
  }
  return "self";
};

export const getSuperAdminRoleIds = async () => {
  const rows = await Role.findAll({
    where: {
      [Op.or]: [{ issuperadmin: true }, { name: ROLE_NAMES.SUPERADMIN }]
    },
    attributes: ["id"]
  });
  return rows.map((row) => Number(row.id)).filter(Boolean);
};

const getUserInstituteIds = async (userId) => {
  const mappings = await UsersInstituteMap.findAll({
    where: { users_id: userId },
    attributes: ["institute_id"]
  });
  return mappings.map((row) => Number(row.institute_id)).filter(Boolean);
};

const getUserIdsForInstitutes = async (instituteIds) => {
  if (!instituteIds.length) {
    return [];
  }

  const mappings = await UsersInstituteMap.findAll({
    where: { institute_id: { [Op.in]: instituteIds } },
    attributes: ["users_id"]
  });
  return [...new Set(mappings.map((row) => Number(row.users_id)).filter(Boolean))];
};

export const resolveUsersListScope = async (auth) => {
  const role = await Role.findByPk(auth.role_id);
  if (!role) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "Role not found"
    });
  }

  const mode = resolveListAccessMode(role);
  if (mode === "all") {
    return { mode: "all" };
  }

  if (mode === "admin") {
    const superAdminRoleIds = await getSuperAdminRoleIds();
    const instituteIds = await getUserInstituteIds(auth.userid);
    const allowedUserIds = await getUserIdsForInstitutes(instituteIds);
    return {
      mode: "admin",
      superAdminRoleIds,
      allowedUserIds
    };
  }

  return { mode: "self", userId: Number(auth.userid) };
};

export const resolveRolesListScope = async (auth) => {
  const role = await Role.findByPk(auth.role_id);
  if (!role) {
    throw new AppError({
      statusCode: 403,
      code: ERROR_CODES.FORBIDDEN,
      message: "Role not found"
    });
  }

  const mode = resolveListAccessMode(role);
  if (mode === "all") {
    return { mode: "all" };
  }
  if (mode === "admin") {
    return { mode: "admin" };
  }

  return { mode: "self", roleId: Number(auth.role_id) };
};

export const applyUsersListScopeToWhere = async ({ auth, where }) => {
  const scope = await resolveUsersListScope(auth);
  if (scope.mode === "all") {
    return;
  }

  if (scope.mode === "self") {
    where.id = scope.userId;
    return;
  }

  if (scope.superAdminRoleIds.length) {
    where.role_id = { [Op.notIn]: scope.superAdminRoleIds };
  }

  if (!scope.allowedUserIds.length) {
    where.id = -1;
    return;
  }

  where.id = { [Op.in]: scope.allowedUserIds };
};

export const applyRolesListScopeToWhere = async ({ auth, where }) => {
  const scope = await resolveRolesListScope(auth);
  if (scope.mode === "all") {
    return;
  }

  if (scope.mode === "self") {
    where.id = scope.roleId;
    return;
  }

  where.issuperadmin = false;
  where.name = { [Op.ne]: ROLE_NAMES.SUPERADMIN };
};

export const assertUserRecordAccess = async ({ auth, userRecord }) => {
  const scope = await resolveUsersListScope(auth);
  if (scope.mode === "all") {
    return;
  }

  if (scope.mode === "self") {
    if (Number(userRecord.id) !== Number(auth.userid)) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Record not found"
      });
    }
    return;
  }

  const superAdminRoleIds = scope.superAdminRoleIds ?? (await getSuperAdminRoleIds());
  if (superAdminRoleIds.includes(Number(userRecord.role_id))) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Record not found"
    });
  }

  const allowedUserIds =
    scope.allowedUserIds ?? (await getUserIdsForInstitutes(await getUserInstituteIds(auth.userid)));
  if (!allowedUserIds.includes(Number(userRecord.id))) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Record not found"
    });
  }
};

export const assertRoleRecordAccess = async ({ auth, roleRecord }) => {
  const scope = await resolveRolesListScope(auth);
  if (scope.mode === "all") {
    return;
  }

  if (scope.mode === "self") {
    if (Number(roleRecord.id) !== Number(auth.role_id)) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "Record not found"
      });
    }
    return;
  }

  if (isSuperAdminRole(roleRecord)) {
    throw new AppError({
      statusCode: 404,
      code: ERROR_CODES.NOT_FOUND,
      message: "Record not found"
    });
  }
};
