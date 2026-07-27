/**
 * Helpers to read auth context from request (after authenticate middleware).
 */
export const getRequestUserId = (req) => req?.auth?.userid ?? null;

export const getRequestIp = (req) => {
  const forwarded = req?.headers?.["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req?.ip || req?.connection?.remoteAddress || null;
};

export const getRequestMeta = (req) => ({
  userId: getRequestUserId(req),
  ip: getRequestIp(req)
});
