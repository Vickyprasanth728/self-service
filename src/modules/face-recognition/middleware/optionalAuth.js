/**
 * Wraps the host app's authenticate middleware, or passes through when not provided.
 * @param {import('express').RequestHandler} [authenticate]
 * @returns {import('express').RequestHandler}
 */
export function optionalAuth(authenticate) {
  if (typeof authenticate === "function") {
    return authenticate;
  }
  return (_req, _res, next) => next();
}
