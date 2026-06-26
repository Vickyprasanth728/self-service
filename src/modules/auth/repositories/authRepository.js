import { Op } from "sequelize";
import { sequelize } from "../../../config/database.js";
import {
  AuditLog,
  PasswordResetToken,
  RefreshToken,
  Role,
  User,
  UserLog,
  UsersInstituteMap,
  Institute
} from "../../../models/index.js";
export class AuthRepository {
  async findUserForLogin(username) {
    return User.findOne({
      where: { username },
      include: [{ model: Role, required: true }]
    });
  }

  async findActiveUserByEmail(email) {
    return User.findOne({
      where: sequelize.where(sequelize.fn("LOWER", sequelize.col("email")), email)
    });
  }

  async invalidateActivePasswordResetTokens(userId, transaction) {
    await PasswordResetToken.update(
      {
        isused: true,
        usedat: new Date(),
        lastmodifiedat: new Date(),
        lastmodifiedby: userId
      },
      {
        where: {
          users_id: userId,
          isused: false
        },
        transaction
      }
    );
  }

  async createPasswordResetToken({ userId, tokenHash, expiresAt, transaction }) {
    return PasswordResetToken.create(
      {
        users_id: userId,
        token_hash: tokenHash,
        expiresat: expiresAt,
        isused: false,
        createdat: new Date(),
        createdby: userId,
        lastmodifiedby: userId
      },
      { transaction }
    );
  }

  async findActivePasswordResetToken(tokenHash) {
    return PasswordResetToken.findOne({
      where: {
        token_hash: tokenHash,
        isused: false,
        expiresat: { [Op.gt]: new Date() }
      }
    });
  }

  async markPasswordResetTokenUsed(id, userId, transaction) {
    await PasswordResetToken.update(
      {
        isused: true,
        usedat: new Date(),
        lastmodifiedat: new Date(),
        lastmodifiedby: userId
      },
      { where: { id }, transaction }
    );
  }

  async updateUserPassword(userId, passwordHash, transaction) {
    await User.update(
      {
        password: passwordHash,
        lastmodifiedat: new Date(),
        lastmodifiedby: userId
      },
      { where: { id: userId }, transaction }
    );
  }

  async findUserInstitutes(userId) {
    return UsersInstituteMap.findAll({
      where: { users_id: userId },
      include: [{ model: Institute, required: true }],
      attributes: ["id", "institute_id"]
    });
  }

  async createUserLog(userId, createdBy, transaction) {
    return UserLog.create(
      {
        users_id: userId,
        logintime: new Date(),
        createdby: createdBy,
        lastmodifiedby: createdBy
      },
      { transaction }
    );
  }

  async saveRefreshToken({ userId, token, expiresAt, createdBy, transaction }) {
    return RefreshToken.create(
      {
        users_id: userId,
        token,
        expiresat: expiresAt,
        isrevoked: false,
        createdby: createdBy,
        lastmodifiedby: createdBy
      },
      { transaction }
    );
  }

  async findRefreshToken(token) {
    return RefreshToken.findOne({
      where: {
        token,
        isrevoked: false,
        expiresat: { [Op.gt]: new Date() }
      }
    });
  }

  async revokeRefreshToken(id, lastmodifiedby, transaction) {
    await RefreshToken.update(
      { isrevoked: true, lastmodifiedat: new Date(), lastmodifiedby },
      { where: { id }, transaction }
    );
  }

  async revokeAllRefreshTokensByUser(userId, lastmodifiedby, transaction) {
    await RefreshToken.update(
      { isrevoked: true, lastmodifiedat: new Date(), lastmodifiedby },
      { where: { users_id: userId, isrevoked: false }, transaction }
    );
  }

  async updateUserLogLogout(userId, transaction) {
    const activeSession = await UserLog.findOne({
      where: { users_id: userId, logouttime: null },
      order: [["logintime", "DESC"]],
      transaction
    });

    if (activeSession) {
      await activeSession.update({ logouttime: new Date() }, { transaction });
    }
  }

  async createAuditLog(payload, transaction) {
    return AuditLog.create(payload, { transaction });
  }
}

export const authRepository = new AuthRepository();
