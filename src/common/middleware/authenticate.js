import { User } from "../../models/index.js";
import { AppError } from "../errors/AppError.js";
import { ERROR_CODES } from "../errors/errorCodes.js";
import { verifyAccessToken } from "../../modules/auth/services/tokenService.js";

export const authenticate = async (req, _res, next) => {
  try {
    const authorization = req.headers.authorization;
    if (!authorization || !authorization.startsWith("Bearer ")) {
      throw new AppError({
        statusCode: 401,
        code: ERROR_CODES.UNAUTHORIZED,
        message: "Missing or invalid authorization header"
      });
    }

    const token = authorization.replace("Bearer ", "").trim();
    const decoded = verifyAccessToken(token);

    const user = await User.findByPk(decoded.userid);
    if (!user || !user.status) {
      throw new AppError({
        statusCode: 401,
        code: ERROR_CODES.UNAUTHORIZED,
        message: "User is not active or does not exist"
      });
    }

    req.auth = {
      userid: decoded.userid,
      role_id: decoded.role_id,
      username: decoded.username
    };
    return next();
  } catch (error) {
    return next(
      error.statusCode
        ? error
        : new AppError({
            statusCode: 401,
            code: ERROR_CODES.UNAUTHORIZED,
            message: "Invalid or expired token"
          })
    );
  }
};
