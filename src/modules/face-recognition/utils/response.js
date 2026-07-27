/**
 * Module-local response shape (matches face recognition API contract).
 * Isolated from the rest of the Self Service API response helpers.
 */
export function success(res, data = null, message = "Success", status = 200) {
  return res.status(status).json({ success: true, message, data });
}

export function error(res, message = "Error", status = 400, code = "ERROR") {
  return res.status(status).json({ success: false, message, code });
}
