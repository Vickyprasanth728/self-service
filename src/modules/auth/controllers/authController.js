import { successResponse } from "../../../common/response/apiResponse.js";
import { authService } from "../services/authService.js";
import { validateLogin, validateLogout, validateRefresh, validateForgotPassword, validateResetPassword } from "../validators/authValidator.js";

const requestMeta = (req) => ({
  ip: req.ip,
  userAgent: req.headers["user-agent"] || ""
});

export const login = async (req, res, next) => {
  try {
    const payload = validateLogin(req.body);
    const data = await authService.login({ ...payload, ...requestMeta(req) });
    return res.status(200).json({
      status: true,
      message: "Logged in successfull...",
      username: data.username,
      userId: data.userId,
      image: data.image,
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      institutes: data.institutes,
      sidebar: data.sidebar
    });
  } catch (error) {
    return next(error);
  }
};

export const refresh = async (req, res, next) => {
  try {
    const payload = validateRefresh(req.body);
    const data = await authService.refresh({ ...payload, ...requestMeta(req) });
    return successResponse(res, "Token refreshed successfully", data);
  } catch (error) {
    return next(error);
  }
};

export const logout = async (req, res, next) => {
  try {
    const payload = validateLogout(req.body);
    await authService.logout({
      userid: req.auth.userid,
      ...payload,
      ...requestMeta(req)
    });
    return successResponse(res, "Logout successful", {});
  } catch (error) {
    return next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    const payload = validateForgotPassword(req.body);
    const data = await authService.forgotPassword({ ...payload, ...requestMeta(req) });
    return successResponse(res, data.message, {});
  } catch (error) {
    return next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    const payload = validateResetPassword(req.body);
    const data = await authService.resetPassword({ ...payload, ...requestMeta(req) });
    return successResponse(res, data.message, {});
  } catch (error) {
    return next(error);
  }
};
