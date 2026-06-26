export const successResponse = (res, message = "", data = {}, statusCode = 200) =>
  res.status(statusCode).json({
    // success: true,
    status: true,
    message,
    // message,
    data
  });

export const failureResponse = (
  res,
  {
    statusCode = 500,
    message = "Internal server error",
    errors = []
  }
) => {
  const resolvedMessage = errors[0]?.message || message || "Internal server error";

  return res.status(statusCode).json({
    status: false,
    message: resolvedMessage,
    ...(errors.length ? { errors } : {})
  });
};
