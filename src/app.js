import path from "path";
import express from "express";
import routes from "./routes/index.js";
import { requestContext } from "./common/middleware/requestContext.js";
import { applySecurityMiddleware } from "./common/middleware/security.js";
import { notFoundHandler } from "./common/middleware/notFound.js";
import { errorHandler } from "./common/middleware/errorHandler.js";
import { setupSwagger } from "./docs/swagger.js";
import { responseLogger } from "./common/middleware/responseLogger.js";
import { USER_IMAGE_UPLOAD_DIR } from "./modules/crud/utils/userImageStorage.js";
import { authenticate } from "./common/middleware/authenticate.js";
import { mountFaceModule } from "./modules/face-recognition/index.js";

const app = express();

app.disable("x-powered-by");

const jsonVerify = (req, _res, buf) => {
  if (req.originalUrl?.includes("/razorpay/webhook")) {
    req.rawBody = buf.toString("utf8");
  }
};

/** Face enroll/recognize send large base64 images — keep other routes at 1mb. */
const isFaceModuleRoute = (req) => {
  const url = req.originalUrl || req.url || "";
  return /\/(?:api\/)?v1\/(?:face|patrons)(?:\/|$|\?)/.test(url);
};

app.use((req, res, next) => {
  const limit = isFaceModuleRoute(req) ? "50mb" : "1mb";
  return express.json({ limit, verify: jsonVerify })(req, res, next);
});
app.use((req, res, next) => {
  const limit = isFaceModuleRoute(req) ? "50mb" : "1mb";
  return express.urlencoded({ extended: true, limit })(req, res, next);
});

app.use(requestContext);
applySecurityMiddleware(app);
app.use("/api/v1/uploads/users", express.static(USER_IMAGE_UPLOAD_DIR));
app.use(responseLogger);
setupSwagger(app);
// Primary mount (local and correctly configured reverse proxies)
app.use("/api/v1", routes);
// Alias when nginx/apache strips the /api prefix before proxy_pass (live: POST /v1/auth/login)
app.use("/v1", routes);

// Face recognition — isolated module (patrons + face enroll/verify only)
mountFaceModule(app, {
  authenticate,
  uploadsRoot: path.join(process.cwd(), "uploads"),
  autoPreload: false
});

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
