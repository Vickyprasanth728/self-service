import express from "express";
import routes from "./routes/index.js";
import { requestContext } from "./common/middleware/requestContext.js";
import { applySecurityMiddleware } from "./common/middleware/security.js";
import { notFoundHandler } from "./common/middleware/notFound.js";
import { errorHandler } from "./common/middleware/errorHandler.js";
import { setupSwagger } from "./docs/swagger.js";
import { responseLogger } from "./common/middleware/responseLogger.js";
import { USER_IMAGE_UPLOAD_DIR } from "./modules/crud/utils/userImageStorage.js";

const app = express();

app.disable("x-powered-by");
app.use(
  express.json({
    limit: "1mb",
    verify: (req, _res, buf) => {
      if (req.originalUrl?.includes("/razorpay/webhook")) {
        req.rawBody = buf.toString("utf8");
      }
    }
  })
);
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

app.use(requestContext);
applySecurityMiddleware(app);
app.use("/api/v1/uploads/users", express.static(USER_IMAGE_UPLOAD_DIR));
app.use(responseLogger);
setupSwagger(app);
// Primary mount (local and correctly configured reverse proxies)
app.use("/api/v1", routes);
// Alias when nginx/apache strips the /api prefix before proxy_pass (live: POST /v1/auth/login)
app.use("/v1", routes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
