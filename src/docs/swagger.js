import swaggerUi from "swagger-ui-express";
import YAML from "yamljs";
import { fileURLToPath } from "url";

const spec = YAML.load(fileURLToPath(new URL("./openapi.yaml", import.meta.url)));

export const setupSwagger = (app) => {
  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(spec));
};
