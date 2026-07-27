import { createRequire } from "module";

const require = createRequire(import.meta.url);
const Module = require("module");

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  if (request === "@tensorflow/tfjs-node") {
    return originalResolve.call(this, "@tensorflow/tfjs", parent, isMain, options);
  }
  return originalResolve.call(this, request, parent, isMain, options);
};
