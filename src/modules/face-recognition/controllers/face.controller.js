import * as faceService from "../services/face.service.js";
import * as patronService from "../services/patron.service.js";
import { success, error } from "../utils/response.js";

function isNoFaceError(message = "") {
  return String(message).toLowerCase().includes("no face detected");
}

export async function detect(req, res) {
  const { image } = req.body;
  if (!image) return error(res, "image is required", 400);

  try {
    const result = await faceService.detectFace(image);
    return success(res, result);
  } catch (err) {
    return error(res, err.message, 400);
  }
}

export async function enroll(req, res) {
  const { patronId, instituteId, image, pose, auto } = req.body;

  if (!patronId || !image) {
    return error(res, "patronId and image are required", 400);
  }

  const patron = await patronService.getPatronByCode(patronId, instituteId);
  if (!patron) return error(res, "Patron not found", 404);

  try {
    const result = await faceService.enrollFace({
      patronDbId: patron.id,
      patronCode: patron.patron_id,
      image,
      pose: pose || "front",
      auto: !!auto
    });

    if (auto && !result.enrolled) {
      return success(res, result, "No face detected");
    }

    return success(res, result, "Face enrolled successfully", 201);
  } catch (err) {
    if (auto && isNoFaceError(err.message)) {
      return success(res, { enrolled: false, detected: false }, "No face detected");
    }
    return error(res, err.message, 400);
  }
}

export async function recognize(req, res) {
  const { image, instituteId, terminalId, source, auto } = req.body;

  if (!image) {
    return error(res, "image is required", 400);
  }

  try {
    const result = await faceService.recognizeFace(image, {
      auto: !!auto,
      source: source || "terminal",
      instituteId: instituteId ?? null,
      terminalId: terminalId ?? null
    });

    if (!result.recognized) {
      return success(res, result, result.message || "Face not recognized");
    }

    return success(res, result, "Patron recognized");
  } catch (err) {
    if (auto && isNoFaceError(err.message)) {
      return success(res, {
        recognized: false,
        reason: "no_face",
        message: "No face detected. Please look directly at the camera."
      });
    }
    return error(res, err.message, 400);
  }
}

export async function getFaces(req, res) {
  const patron = await patronService.getPatronById(req.params.patronDbId);
  if (!patron) return error(res, "Patron not found", 404);

  const faces = await faceService.getPatronFaces(patron.id);
  return success(res, faces);
}

export async function removeFace(req, res) {
  const patron = await patronService.getPatronById(req.params.patronDbId);
  if (!patron) return error(res, "Patron not found", 404);

  const result = await faceService.deletePatronFace(patron.id);

  if (!result.deleted) {
    return error(res, result.message, 404);
  }

  return success(res, result, "Face profile removed");
}
