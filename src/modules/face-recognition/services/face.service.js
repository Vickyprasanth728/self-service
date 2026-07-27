import "../shims/register-tfjs.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import sharp from "sharp";
import * as tf from "@tensorflow/tfjs";
import * as wasm from "@tensorflow/tfjs-backend-wasm";
import * as faceapi from "@vladmandic/face-api";
import { faceModuleConfig } from "../config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_MODELS = path.join(__dirname, "..", "models");
const BUNDLED_MODELS = path.join(process.cwd(), "node_modules", "@vladmandic", "face-api", "model");

/** @type {typeof faceModuleConfig} */
let config = { ...faceModuleConfig };
/** @type {(sql: string, params?: any[]) => Promise<any>} */
let query = async () => {
  throw new Error("Face service not initialized. Call initFaceService({ query }) first.");
};
/** @type {string} */
let uploadsRoot = path.join(process.cwd(), faceModuleConfig.uploadDir);

let INPUT_SIZE = config.inputSize;
let MAX_IMAGE_WIDTH = config.maxImageWidth;
let THRESHOLD = config.matchThreshold;
let SINGLE_ENROLL_THRESHOLD = config.singleEnrollThreshold;
let MATCH_MARGIN = config.matchMargin;
let DETECT_OPTIONS = new faceapi.TinyFaceDetectorOptions({
  inputSize: INPUT_SIZE,
  scoreThreshold: 0.45
});

let modelsLoaded = false;
let modelsLoading = null;
let embeddingCache = [];

function resolveModelsPath() {
  if (config.modelsPath) return config.modelsPath;
  const marker = path.join(LOCAL_MODELS, "tiny_face_detector_model.bin");
  if (fs.existsSync(marker)) return LOCAL_MODELS;
  if (fs.existsSync(path.join(BUNDLED_MODELS, "tiny_face_detector_model.bin"))) return BUNDLED_MODELS;
  return LOCAL_MODELS;
}

/**
 * @param {object} options
 * @param {Function} options.query
 * @param {object} [options.config]
 * @param {string} [options.uploadsRoot]
 */
export function initFaceService(options = {}) {
  if (typeof options.query !== "function") {
    throw new Error("initFaceService requires a query(sql, params) function");
  }
  query = options.query;
  if (options.config) {
    config = { ...faceModuleConfig, ...options.config };
  }
  if (options.uploadsRoot) {
    uploadsRoot = options.uploadsRoot;
  } else {
    uploadsRoot = path.join(process.cwd(), config.uploadDir);
  }

  INPUT_SIZE = config.inputSize;
  MAX_IMAGE_WIDTH = config.maxImageWidth;
  THRESHOLD = config.matchThreshold;
  SINGLE_ENROLL_THRESHOLD = config.singleEnrollThreshold;
  MATCH_MARGIN = config.matchMargin;
  DETECT_OPTIONS = new faceapi.TinyFaceDetectorOptions({
    inputSize: INPUT_SIZE,
    scoreThreshold: 0.45
  });
}

function parseEmbedding(raw) {
  return typeof raw === "string" ? JSON.parse(raw) : raw;
}

function euclideanDistance(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

function distanceToConfidence(distance) {
  return Math.max(0, Math.min(1, 1 - distance / 1.2));
}

async function initBackend() {
  const wasmDir = path.join(process.cwd(), "node_modules", "@tensorflow", "tfjs-backend-wasm", "dist");
  wasm.setWasmPaths(`${wasmDir}${path.sep}`);

  try {
    await tf.setBackend("wasm");
    await tf.ready();
    console.log("Face inference backend: wasm");
  } catch {
    await tf.setBackend("cpu");
    await tf.ready();
    console.log("Face inference backend: cpu");
  }
}

export async function refreshEmbeddingCache() {
  const rows = await query(
    `SELECT pf.face_embedding, p.id, p.patron_id, p.name, p.institute_id, p.terminal_id
     FROM patron_faces pf
     JOIN patrons p ON pf.patron_id = p.id
     WHERE p.status = 'active'`
  );

  embeddingCache = (rows || []).map((row) => ({
    embedding: parseEmbedding(row.face_embedding),
    id: row.id,
    patron_id: row.patron_id,
    name: row.name,
    institute_id: row.institute_id,
    terminal_id: row.terminal_id
  }));
}

export async function preloadModels() {
  if (modelsLoaded) return true;
  if (modelsLoading) return modelsLoading;

  modelsLoading = (async () => {
    const modelsPath = resolveModelsPath();
    const marker = path.join(modelsPath, "tiny_face_detector_model.bin");
    if (!fs.existsSync(marker)) {
      console.warn("Face models not found. Run: npm run download-face-models");
      modelsLoading = null;
      return false;
    }

    await initBackend();

    console.log("Loading face models (tiny/fast)...");
    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromDisk(modelsPath),
      faceapi.nets.faceLandmark68TinyNet.loadFromDisk(modelsPath),
      faceapi.nets.faceRecognitionNet.loadFromDisk(modelsPath)
    ]);

    const warmup = tf.zeros([1, INPUT_SIZE, INPUT_SIZE, 3]);
    await faceapi.detectSingleFace(warmup, DETECT_OPTIONS).withFaceLandmarks(true).withFaceDescriptor();
    await faceapi.detectAllFaces(warmup, DETECT_OPTIONS).withFaceLandmarks(true).withFaceDescriptors();
    warmup.dispose();

    await refreshEmbeddingCache();
    modelsLoaded = true;
    console.log(`Face models ready. ${embeddingCache.length} enrolled face(s) cached.`);
    return true;
  })().catch((err) => {
    modelsLoading = null;
    throw err;
  });

  return modelsLoading;
}

async function ensureModels() {
  return preloadModels();
}

function base64ToBuffer(base64) {
  const data = base64.replace(/^data:image\/\w+;base64,/, "");
  return Buffer.from(data, "base64");
}

async function imageToTensor(base64Image) {
  const buffer = base64ToBuffer(base64Image);
  const { data, info } = await sharp(buffer)
    .resize(MAX_IMAGE_WIDTH, MAX_IMAGE_WIDTH, { fit: "inside", withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = new Uint8Array(data);
  const tensor3d = tf.tensor3d(pixels, [info.height, info.width, info.channels]);
  const tensor4d = tf.expandDims(tensor3d, 0);
  tensor3d.dispose();
  return tensor4d;
}

async function quickDetect(tensor) {
  const detection = await faceapi.detectSingleFace(tensor, DETECT_OPTIONS);
  return !!detection;
}

async function detectWithDescriptor(tensor) {
  return faceapi.detectSingleFace(tensor, DETECT_OPTIONS).withFaceLandmarks(true).withFaceDescriptor();
}

function matchEmbedding(embedding, { instituteId } = {}) {
  const candidates =
    instituteId != null && instituteId !== ""
      ? embeddingCache.filter((f) => String(f.institute_id) === String(instituteId))
      : embeddingCache;

  if (!candidates.length) {
    return {
      bestMatch: null,
      secondMatch: null,
      bestDistance: Infinity,
      secondDistance: Infinity,
      recognized: false,
      confidence: 0,
      rejectReason: embeddingCache.length ? "no_enrollments" : "no_enrollments",
      effectiveThreshold: THRESHOLD
    };
  }

  let bestMatch = null;
  let secondMatch = null;
  let bestDistance = Infinity;
  let secondDistance = Infinity;

  for (const face of candidates) {
    const distance = euclideanDistance(embedding, face.embedding);
    if (distance < bestDistance) {
      secondDistance = bestDistance;
      secondMatch = bestMatch;
      bestDistance = distance;
      bestMatch = face;
    } else if (distance < secondDistance) {
      secondDistance = distance;
      secondMatch = face;
    }
  }

  const effectiveThreshold = candidates.length <= 1 ? SINGLE_ENROLL_THRESHOLD : THRESHOLD;
  let recognized = bestDistance < effectiveThreshold;
  let rejectReason = null;

  if (!recognized) {
    rejectReason = "distance_above_threshold";
  } else if (secondMatch && bestDistance + MATCH_MARGIN >= secondDistance) {
    recognized = false;
    rejectReason = "ambiguous_match";
  }

  return {
    bestMatch,
    secondMatch,
    bestDistance,
    secondDistance,
    recognized,
    confidence: distanceToConfidence(bestDistance),
    rejectReason,
    effectiveThreshold
  };
}

function buildFaceMatchResult(embedding, options = {}) {
  const match = matchEmbedding(embedding, options);
  const distance = Number.isFinite(match.bestDistance) ? Number(match.bestDistance.toFixed(4)) : null;

  return {
    recognized: match.recognized,
    patronId: match.recognized ? match.bestMatch.patron_id : null,
    patronName: match.recognized ? match.bestMatch.name : null,
    patronDbId: match.recognized ? match.bestMatch.id : null,
    confidence: Number(match.confidence.toFixed(4)),
    distance,
    nearestMatchName: match.bestMatch?.name ?? null,
    nearestDistance: distance,
    secondNearestName: match.secondMatch?.name ?? null,
    secondNearestDistance: Number.isFinite(match.secondDistance)
      ? Number(match.secondDistance.toFixed(4))
      : null,
    rejectReason: match.recognized ? null : match.rejectReason,
    matchThreshold: match.effectiveThreshold
  };
}

function logFaceAsync({ patronId, instituteId, terminalId, confidence, source, recognized }) {
  setImmediate(() => {
    query(
      `INSERT INTO face_logs (patron_id, institute_id, terminal_id, confidence, source, recognized)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [patronId, instituteId, terminalId, confidence, source, recognized]
    ).catch(() => {});
  });
}

export async function detectFace(base64Image) {
  await ensureModels();
  const tensor = await imageToTensor(base64Image);
  try {
    return { detected: await quickDetect(tensor) };
  } finally {
    tensor.dispose();
  }
}

export async function saveFaceImage(base64Image, patronCode, pose) {
  const dir = path.join(uploadsRoot, "faces", String(patronCode));
  fs.mkdirSync(dir, { recursive: true });
  const filename = `${pose}_${Date.now()}.jpg`;
  const filepath = path.join(dir, filename);
  const buffer = base64ToBuffer(base64Image);
  await sharp(buffer)
    .resize(320, 320, { fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 80 })
    .toFile(filepath);
  return path.join(config.uploadDir, "faces", String(patronCode), filename).replace(/\\/g, "/");
}

function cleanupOldFaceFiles(oldFaces) {
  setImmediate(() => {
    for (const face of oldFaces) {
      if (!face.face_image) continue;
      const fullPath = path.isAbsolute(face.face_image)
        ? face.face_image
        : path.join(process.cwd(), face.face_image);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
    }
  });
}

export async function enrollFace({ patronDbId, patronCode, image, pose = "front", auto = false }) {
  await ensureModels();

  const tensor = await imageToTensor(image);
  let embedding;

  try {
    const detection = await detectWithDescriptor(tensor);
    if (!detection) {
      if (auto) return { enrolled: false, detected: false };
      throw new Error("No face detected in image. Face the camera directly with good lighting.");
    }
    embedding = Array.from(detection.descriptor);
  } finally {
    tensor.dispose();
  }

  const [imagePath, oldFaces] = await Promise.all([
    saveFaceImage(image, patronCode, pose),
    query(`SELECT face_image FROM patron_faces WHERE patron_id = ?`, [patronDbId])
  ]);

  await query(`DELETE FROM patron_faces WHERE patron_id = ?`, [patronDbId]);
  await query(
    `INSERT INTO patron_faces (patron_id, pose, face_embedding, face_image) VALUES (?, ?, ?, ?)`,
    [patronDbId, pose, JSON.stringify(embedding), imagePath]
  );

  cleanupOldFaceFiles(oldFaces || []);
  await refreshEmbeddingCache();

  return { enrolled: true, imagePath };
}

export async function recognizeFace(base64Image, options = {}) {
  const {
    auto = false,
    source = "terminal",
    instituteId = null,
    terminalId = null
  } = options;

  await ensureModels();

  const scopedCache =
    instituteId != null && instituteId !== ""
      ? embeddingCache.filter((f) => String(f.institute_id) === String(instituteId))
      : embeddingCache;

  if (!scopedCache.length) {
    return {
      recognized: false,
      reason: "no_enrollments",
      message: "No active enrolled faces are registered yet."
    };
  }

  const tensor = await imageToTensor(base64Image);
  let embedding;

  try {
    const detection = await detectWithDescriptor(tensor);
    if (!detection) {
      return {
        recognized: false,
        reason: "no_face",
        message: "No face detected. Please look directly at the camera."
      };
    }
    embedding = Array.from(detection.descriptor);
  } catch (err) {
    if (auto) {
      logFaceAsync({
        patronId: null,
        instituteId,
        terminalId,
        confidence: 0,
        source,
        recognized: false
      });
    } else {
      await query(
        `INSERT INTO face_logs (patron_id, institute_id, terminal_id, confidence, source, recognized)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [null, instituteId, terminalId, 0, source, false]
      );
    }
    throw err;
  } finally {
    tensor.dispose();
  }

  const match = buildFaceMatchResult(embedding, { instituteId });

  if (auto && !match.recognized) {
    logFaceAsync({
      patronId: null,
      instituteId,
      terminalId,
      confidence: 0,
      source,
      recognized: false
    });
  } else {
    await query(
      `INSERT INTO face_logs (patron_id, institute_id, terminal_id, confidence, source, recognized)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        match.recognized ? match.patronDbId : null,
        instituteId,
        terminalId,
        match.recognized ? match.confidence : 0,
        source,
        match.recognized
      ]
    );
  }

  if (!match.recognized) {
    return {
      recognized: false,
      reason: "not_registered",
      message: "Your face is not registered.",
      confidence: match.confidence,
      distance: match.distance,
      nearestMatchName: match.nearestMatchName,
      matchThreshold: match.matchThreshold,
      rejectReason: match.rejectReason
    };
  }

  return {
    recognized: true,
    patronId: match.patronId,
    name: match.patronName,
    dbId: match.patronDbId,
    confidence: match.confidence,
    distance: match.distance
  };
}

export async function getPatronFaces(patronDbId) {
  return query(
    `SELECT id, pose, face_image, created_at FROM patron_faces WHERE patron_id = ? ORDER BY created_at DESC`,
    [patronDbId]
  );
}

export async function deletePatronFace(patronDbId) {
  const faces = await query(`SELECT face_image FROM patron_faces WHERE patron_id = ?`, [patronDbId]);

  if (!faces?.length) {
    return { deleted: false, message: "No face profile found for this patron" };
  }

  await query(`DELETE FROM patron_faces WHERE patron_id = ?`, [patronDbId]);
  cleanupOldFaceFiles(faces);
  await refreshEmbeddingCache();

  return { deleted: true, count: faces.length };
}
