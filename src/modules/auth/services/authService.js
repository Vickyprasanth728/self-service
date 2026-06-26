import bcrypt from "bcrypt";
import { sequelize } from "../../../config/database.js";
import { env } from "../../../config/env.js";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";
import { sendPasswordResetEmail } from "../../../integrations/email/mailService.js";
import { authRepository } from "../repositories/authRepository.js";
import { sidebarService } from "../../sidebar/services/sidebarService.js";
import {
  createPasswordResetToken,
  hashPasswordResetToken
} from "../utils/passwordResetToken.js";
import {
  refreshTokenExpiryDate,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken
} from "./tokenService.js";

export class AuthService {
  async login({ username, password, ip, userAgent }) {
    const user = await authRepository.findUserForLogin(username);
    if (!user) {
      throw new AppError({
        statusCode: 401,
        code: ERROR_CODES.UNAUTHORIZED,
        message: "Invalid username or password"
      });
    }

    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      throw new AppError({
        statusCode: 401,
        code: ERROR_CODES.UNAUTHORIZED,
        message: "Invalid username or password"
      });
    }

    if (!user.status) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "User is inactive"
      });
    }

    const mappedInstitutes = await authRepository.findUserInstitutes(user.id);
    if (!mappedInstitutes.length) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "No institute mapping found for user"
      });
    }

    const institutes = mappedInstitutes.map((item) => ({
      id: item.institute.id,
      name: item.institute.name
    }));

    const tokenPayload = {
      userid: user.id,
      userId: user.id,
      role_id: user.role_id,
      roleId: user.role_id,
      role: user.role?.name ?? null,
      username: user.username,
      institutes
    };

    const accesstoken = signAccessToken(tokenPayload);
    const refreshtoken = signRefreshToken(tokenPayload);
    const expiresAt = refreshTokenExpiryDate();

    await sequelize.transaction(async (transaction) => {
      await authRepository.createUserLog(user.id, user.id, transaction);
      await authRepository.saveRefreshToken({
        userId: user.id,
        token: refreshtoken,
        expiresAt,
        createdBy: user.id,
        transaction
      });
      await authRepository.createAuditLog(
        {
          users_id: user.id,
          action: "AUTH_LOGIN",
          entity_name: "users",
          entity_id: user.id,
          payload: { username: user.username },
          ipaddress: ip,
          useragent: userAgent,
          createdat: new Date()
        },
        transaction
      );
    });

    const defaultInstituteId = institutes[0]?.id ?? null;
    const sidebar = await sidebarService.getSidebarForRole({
      roleId: user.role_id,
      instituteId: defaultInstituteId
    });

    return {
      userId: user.id,
      username: user.username,
      image: user.image || "",
      accessToken: accesstoken,
      refreshToken: refreshtoken,
      institutes,
      sidebar
    };
  }

  buildPasswordResetUrl(token) {
    const baseUrl = env.app.publicUrl;
    if (!baseUrl) {
      throw new AppError({
        statusCode: 503,
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message:
          "Password reset is not configured. Set APP_PUBLIC_URL to your frontend URL (e.g. http://localhost:3000)."
      });
    }
    return `${baseUrl}/reset-password?token=${encodeURIComponent(token)}`;
  }

  async forgotPassword({ email, ip, userAgent }) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const user = await authRepository.findActiveUserByEmail(normalizedEmail);
    if (!user) {
      throw new AppError({
        statusCode: 404,
        code: ERROR_CODES.NOT_FOUND,
        message: "email not found"
      });
    }

    if (!user.status) {
      throw new AppError({
        statusCode: 403,
        code: ERROR_CODES.FORBIDDEN,
        message: "User is inactive"
      });
    }

    const { token, tokenHash } = createPasswordResetToken();
    const expiresAt = new Date(Date.now() + env.auth.passwordResetExpiryMinutes * 60 * 1000);

    await sequelize.transaction(async (transaction) => {
      await authRepository.invalidateActivePasswordResetTokens(user.id, transaction);
      await authRepository.createPasswordResetToken({
        userId: user.id,
        tokenHash,
        expiresAt,
        transaction
      });
      await authRepository.createAuditLog(
        {
          users_id: user.id,
          action: "AUTH_FORGOT_PASSWORD",
          entity_name: "users",
          entity_id: user.id,
          payload: { email: normalizedEmail },
          ipaddress: ip,
          useragent: userAgent,
          createdat: new Date()
        },
        transaction
      );
    });

    try {
      await sendPasswordResetEmail({
        to: normalizedEmail,
        username: user.username,
        resetUrl: this.buildPasswordResetUrl(token)
      });
    } catch (error) {
      await authRepository.invalidateActivePasswordResetTokens(user.id);
      throw new AppError({
        statusCode: 503,
        code: ERROR_CODES.INTERNAL_SERVER_ERROR,
        message: "Unable to send password reset email. Please try again later."
      });
    }

    return {
      message: "Password reset link has been sent to your email"
    };
  }

  async resetPassword({ token, password, ip, userAgent }) {
    const tokenHash = hashPasswordResetToken(token);
    const resetToken = await authRepository.findActivePasswordResetToken(tokenHash);
    if (!resetToken) {
      throw new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "Invalid or expired reset token"
      });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);

    await sequelize.transaction(async (transaction) => {
      await authRepository.updateUserPassword(resetToken.users_id, passwordHash, transaction);
      await authRepository.markPasswordResetTokenUsed(resetToken.id, resetToken.users_id, transaction);
      await authRepository.revokeAllRefreshTokensByUser(resetToken.users_id, resetToken.users_id, transaction);
      await authRepository.createAuditLog(
        {
          users_id: resetToken.users_id,
          action: "AUTH_RESET_PASSWORD",
          entity_name: "users",
          entity_id: resetToken.users_id,
          payload: {},
          ipaddress: ip,
          useragent: userAgent,
          createdat: new Date()
        },
        transaction
      );
    });

    return {
      message: "Password reset successful"
    };
  }

  async refresh({ refreshtoken, ip, userAgent }) {
    let decoded;
    try {
      decoded = verifyRefreshToken(refreshtoken);
    } catch {
      throw new AppError({
        statusCode: 401,
        code: ERROR_CODES.UNAUTHORIZED,
        message: "Invalid or expired refresh token"
      });
    }

    const storedToken = await authRepository.findRefreshToken(refreshtoken);
    if (!storedToken) {
      throw new AppError({
        statusCode: 401,
        code: ERROR_CODES.UNAUTHORIZED,
        message: "Refresh token is not active"
      });
    }

    const newPayload = {
      userid: decoded.userid,
      role_id: decoded.role_id,
      username: decoded.username
    };
    const newAccessToken = signAccessToken(newPayload);
    const newRefreshToken = signRefreshToken(newPayload);

    await sequelize.transaction(async (transaction) => {
      await authRepository.revokeRefreshToken(storedToken.id, decoded.userid, transaction);
      await authRepository.saveRefreshToken({
        userId: decoded.userid,
        token: newRefreshToken,
        expiresAt: refreshTokenExpiryDate(),
        createdBy: decoded.userid,
        transaction
      });
      await authRepository.createAuditLog(
        {
          users_id: decoded.userid,
          action: "AUTH_REFRESH",
          entity_name: "refreshtokens",
          entity_id: storedToken.id,
          payload: {},
          ipaddress: ip,
          useragent: userAgent,
          createdat: new Date()
        },
        transaction
      );
    });

    return {
      accesstoken: newAccessToken,
      refreshtoken: newRefreshToken
    };
  }

  async logout({ userid, refreshtoken, ip, userAgent }) {
    const storedToken = await authRepository.findRefreshToken(refreshtoken);
    if (!storedToken || Number(storedToken.users_id) !== Number(userid)) {
      throw new AppError({
        statusCode: 401,
        code: ERROR_CODES.UNAUTHORIZED,
        message: "Invalid refresh token"
      });
    }

    await sequelize.transaction(async (transaction) => {
      await authRepository.revokeRefreshToken(storedToken.id, userid, transaction);
      await authRepository.updateUserLogLogout(userid, transaction);
      await authRepository.createAuditLog(
        {
          users_id: userid,
          action: "AUTH_LOGOUT",
          entity_name: "users",
          entity_id: userid,
          payload: {},
          ipaddress: ip,
          useragent: userAgent,
          createdat: new Date()
        },
        transaction
      );
    });
  }
}

export const authService = new AuthService();
