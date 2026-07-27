/**
 * Face recognition module defaults.
 * Edit here — this module does not rely on FACE_* env vars.
 */
export const faceModuleConfig = {
  // Face inference
  inputSize: 224,
  maxImageWidth: 320,
  matchThreshold: 0.45,
  singleEnrollThreshold: 0.4,
  matchMargin: 0.08,

  // Storage (relative to process.cwd() unless uploadsRoot is passed at mount)
  uploadDir: "uploads",
  modelsPath: null, // null = auto-detect local models/ folder

  // Mounted on app (project uses /api/v1 and /v1 alias)
  patronRoutePrefix: "/api/v1/patrons",
  faceRoutePrefix: "/api/v1/face",
  patronRouteAlias: "/v1/patrons",
  faceRouteAlias: "/v1/face",

  // Static files for enrolled photos
  uploadsUrlPrefix: "/uploads"
};
