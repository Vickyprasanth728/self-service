import path from "path";
import express from "express";
import { faceModuleConfig } from "./config.js";
import { createPatronRouter } from "./routes/patron.routes.js";
import { createFaceRouter } from "./routes/face.routes.js";
import { initFaceService, preloadModels } from "./services/face.service.js";
import { initPatronService } from "./services/patron.service.js";
import { optionalAuth } from "./middleware/optionalAuth.js";
import { faceDbQuery } from "./utils/dbQuery.js";

let initialized = false;

/**
 * Mount face recognition module on the existing Express app.
 * Does not alter unrelated routes or global project config beyond optional uploads static.
 *
 * @param {import('express').Application} app
 * @param {object} options
 * @param {Function} [options.query] - DB query(sql, params); defaults to Sequelize adapter
 * @param {Function} [options.authenticate] - JWT/auth middleware for admin routes
 * @param {string} [options.uploadsRoot] - absolute path to uploads folder
 * @param {boolean} [options.autoPreload=false] - preload models immediately (prefer after DB connect)
 * @param {object} [options.config] - partial override of faceModuleConfig
 */
export function mountFaceModule(app, options = {}) {
  if (initialized) return;

  const {
    query = faceDbQuery,
    authenticate,
    uploadsRoot = path.join(process.cwd(), faceModuleConfig.uploadDir),
    autoPreload = false,
    config
  } = options;

  const mergedConfig = { ...faceModuleConfig, ...(config || {}) };

  initFaceService({ query, config: mergedConfig, uploadsRoot });
  initPatronService({ query });
  initialized = true;

  const auth = optionalAuth(authenticate);
  const patronRoutes = createPatronRouter(auth);
  const faceRoutes = createFaceRouter(auth);

  app.use(mergedConfig.patronRoutePrefix, patronRoutes);
  app.use(mergedConfig.faceRoutePrefix, faceRoutes);

  if (mergedConfig.patronRouteAlias) {
    app.use(mergedConfig.patronRouteAlias, patronRoutes);
  }
  if (mergedConfig.faceRouteAlias) {
    app.use(mergedConfig.faceRouteAlias, faceRoutes);
  }

  if (uploadsRoot) {
    app.use(mergedConfig.uploadsUrlPrefix, express.static(uploadsRoot));
  }

  if (autoPreload) {
    preloadModels().catch((err) => console.warn("Face model preload failed:", err?.message || err));
  }
}

export { faceModuleConfig } from "./config.js";
export { preloadModels, initFaceService } from "./services/face.service.js";
export { faceDbQuery } from "./utils/dbQuery.js";
