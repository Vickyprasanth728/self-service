import { successResponse } from "../../../common/response/apiResponse.js";
import { uidService } from "../services/uidService.js";

export class UidController {
  async validate(req, res, next) {
    try {
      const data = await uidService.validateByUid(
        {
          uid: req.params.uid,
          ...req.query
        },
        req.auth
      );
      return successResponse(res, "Patron validated successfully", data);
    } catch (error) {
      return next(error);
    }
  }
}

export const uidController = new UidController();
