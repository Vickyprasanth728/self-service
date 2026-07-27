import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODELS_DIR = path.join(__dirname, "..", "models");
const PACKAGE_MODELS = path.join(
  process.cwd(),
  "node_modules",
  "@vladmandic",
  "face-api",
  "model"
);

const REQUIRED = [
  "tiny_face_detector_model-weights_manifest.json",
  "tiny_face_detector_model.bin",
  "face_landmark_68_tiny_model-weights_manifest.json",
  "face_landmark_68_tiny_model.bin",
  "face_recognition_model-weights_manifest.json",
  "face_recognition_model.bin"
];

function copyModels() {
  if (!fs.existsSync(PACKAGE_MODELS)) {
    throw new Error("Run npm install first — @vladmandic/face-api package not found.");
  }

  fs.mkdirSync(MODELS_DIR, { recursive: true });

  for (const file of REQUIRED) {
    const src = path.join(PACKAGE_MODELS, file);
    const dest = path.join(MODELS_DIR, file);

    if (!fs.existsSync(src)) {
      throw new Error(`Missing bundled model file: ${file}`);
    }

    fs.copyFileSync(src, dest);
    console.log(`Copied: ${file}`);
  }

  console.log("Face models ready at:", MODELS_DIR);
}

copyModels();
