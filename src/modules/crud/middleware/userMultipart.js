import { userProfileImageUpload } from "../../../common/middleware/userImageUpload.js";
import { normalizeCrudTableName } from "../config/tableRegistry.js";
import { parseUserCrudPayload } from "../utils/userCrudPayload.js";

export const maybeHandleUserMultipart = (handler) => (req, res, next) => {
  if (normalizeCrudTableName(req.params.table) !== "users") {
    return handler(req, res, next);
  }

  return userProfileImageUpload.single("image")(req, res, (error) => {
    if (error) {
      return next(error);
    }

    return parseUserCrudPayload(req, res, () => handler(req, res, next));
  });
};
