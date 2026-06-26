import fs from "fs";
import multer from "multer";
import path from "path";
import { randomUUID } from "crypto";
import { AppError } from "../errors/AppError.js";
import { ERROR_CODES } from "../errors/errorCodes.js";
import { USER_IMAGE_UPLOAD_DIR } from "../../modules/crud/utils/userImageStorage.js";

const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

const ensureUploadDirectory = () => {
  fs.mkdirSync(USER_IMAGE_UPLOAD_DIR, { recursive: true });
};

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => {
    try {
      ensureUploadDirectory();
      callback(null, USER_IMAGE_UPLOAD_DIR);
    } catch (error) {
      callback(error);
    }
  },
  filename: (_req, file, callback) => {
    const extension = path.extname(file.originalname || "").toLowerCase();
    callback(null, `${Date.now()}-${randomUUID()}${extension}`);
  }
});

const fileFilter = (_req, file, callback) => {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)) {
    return callback(
      new AppError({
        statusCode: 400,
        code: ERROR_CODES.VALIDATION_ERROR,
        message: "image must be a jpeg, png, webp, or gif file"
      })
    );
  }

  return callback(null, true);
};

export const userProfileImageUpload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1
  }
});
