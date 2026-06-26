import fs from "fs/promises";
import path from "path";

export const USER_IMAGE_UPLOAD_DIR = path.resolve(process.cwd(), "uploads", "users");
export const USER_IMAGE_PUBLIC_PREFIX = "/api/v1/uploads/users";

export const buildPublicUserImagePath = (filename) => `${USER_IMAGE_PUBLIC_PREFIX}/${filename}`;

export const resolveStoredUserImagePath = (imageValue) => {
  const value = String(imageValue ?? "").trim();
  if (!value) {
    return null;
  }

  const filename = path.basename(value);
  if (!filename || filename === "." || filename === "..") {
    return null;
  }

  const absolutePath = path.resolve(USER_IMAGE_UPLOAD_DIR, filename);
  if (!absolutePath.startsWith(USER_IMAGE_UPLOAD_DIR)) {
    return null;
  }

  return absolutePath;
};

export const deleteStoredUserImage = async (imageValue) => {
  const absolutePath = resolveStoredUserImagePath(imageValue);
  if (!absolutePath) {
    return;
  }

  try {
    await fs.unlink(absolutePath);
  } catch (error) {
    if (error?.code !== "ENOENT") {
      throw error;
    }
  }
};
