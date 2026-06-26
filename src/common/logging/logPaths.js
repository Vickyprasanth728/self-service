/** Paths excluded from ServLog API lines (noise / probes). */
export const LOG_SKIP_API_PATHS = [
  "/api/v1/isrunning",
  "/v1/isrunning",
  "/api/v1/health",
  "/v1/health",
  "/api/docs",
  "/api/v1/uploads/"
];

export const shouldSkipApiAccessLog = (path = "") => {
  const normalized = String(path).split("?")[0];
  return LOG_SKIP_API_PATHS.some(
    (skip) => normalized === skip || normalized.startsWith(skip)
  );
};
