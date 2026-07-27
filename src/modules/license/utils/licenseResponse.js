export const licenseSuccess = (res, data, statusCode = 200) =>
  res.status(statusCode).json({
    success: true,
    data
  });

export const licenseFailure = (res, err) => {
  const statusCode = err.httpStatus || 500;
  return res.status(statusCode).json({
    success: false,
    code: err.code || "INTERNAL_SERVER_ERROR",
    message: err.message || "Internal server error",
    ...(err.mismatchField ? { mismatchField: err.mismatchField } : {}),
    ...(err.details ? { details: err.details } : {})
  });
};

/**
 * Richer success shape used by /activation/checkStatus
 */
export const activationSuccess = (res, { code, message, data }, statusCode = 200) =>
  res.status(statusCode).json({
    success: true,
    code: code || "OK",
    message: message || "OK",
    data
  });
