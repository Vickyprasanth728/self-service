export const LICENSE_CODES = {
  VALIDATION_ERROR: {
    code: "VALIDATION_ERROR",
    httpStatus: 400,
    message: "Validation failed"
  },
  INVALID_HARDWARE_DETAILS: {
    code: "INVALID_HARDWARE_DETAILS",
    httpStatus: 400,
    message: "Invalid or incomplete hardware details"
  },
  LICENSE_NOT_FOUND: {
    code: "LICENSE_NOT_FOUND",
    httpStatus: 404,
    message: "License not found"
  },
  LICENSE_PENDING_ACTIVATION: {
    code: "LICENSE_PENDING_ACTIVATION",
    httpStatus: 403,
    message: "License is pending activation"
  },
  LICENSE_EXPIRED: {
    code: "LICENSE_EXPIRED",
    httpStatus: 403,
    message: "License has expired"
  },
  LICENSE_EXPIRY_MISSING: {
    code: "LICENSE_EXPIRY_MISSING",
    httpStatus: 403,
    message: "License expiry date is missing"
  },
  LICENSE_REVOKED: {
    code: "LICENSE_REVOKED",
    httpStatus: 403,
    message: "License has been revoked"
  },
  MACHINE_MISMATCH: {
    code: "MACHINE_MISMATCH",
    httpStatus: 403,
    message: "Machine fingerprint mismatch",
    mismatchField: "system_details"
  },
  HARDWARE_MISMATCH: {
    code: "HARDWARE_MISMATCH",
    httpStatus: 403,
    message: "Hardware details mismatch"
  },
  SOFTWARE_MISMATCH: {
    code: "SOFTWARE_MISMATCH",
    httpStatus: 403,
    message: "Software name mismatch",
    mismatchField: "software_name"
  },
  CARD_READER_MISMATCH: {
    code: "CARD_READER_MISMATCH",
    httpStatus: 403,
    message: "Card reader mismatch",
    mismatchField: "card_reader"
  },
  BOOK_READER_MISMATCH: {
    code: "BOOK_READER_MISMATCH",
    httpStatus: 403,
    message: "Book reader mismatch",
    mismatchField: "book_reader"
  },
  TERMINAL_MISMATCH: {
    code: "TERMINAL_MISMATCH",
    httpStatus: 403,
    message: "Terminal name mismatch",
    mismatchField: "terminal_name"
  },
  INSTITUTION_MISMATCH: {
    code: "INSTITUTION_MISMATCH",
    httpStatus: 403,
    message: "Institute name mismatch",
    mismatchField: "institute_name"
  },
  LICENSE_TAMPERED: {
    code: "LICENSE_TAMPERED",
    httpStatus: 403,
    message: "License signature is invalid or tampered"
  },
  INVALID_ACTIVATION_KEY: {
    code: "INVALID_ACTIVATION_KEY",
    httpStatus: 403,
    message: "Invalid activation key"
  },
  INVALID_CLIENT_ID: {
    code: "INVALID_CLIENT_ID",
    httpStatus: 404,
    message: "Client ID is invalid or not registered on activation server"
  },
  ACTIVATION_SERVER_ERROR: {
    code: "ACTIVATION_SERVER_ERROR",
    httpStatus: 502,
    message: "Activation server request failed"
  },
  DATABASE_NOT_READY: {
    code: "DATABASE_NOT_READY",
    httpStatus: 503,
    message: "License database tables are not ready"
  },
  INTERNAL_SERVER_ERROR: {
    code: "INTERNAL_SERVER_ERROR",
    httpStatus: 500,
    message: "Internal server error"
  }
};

export const getLicenseCodeMeta = (codeKey) => {
  const meta = LICENSE_CODES[codeKey];
  if (!meta) {
    return LICENSE_CODES.INTERNAL_SERVER_ERROR;
  }
  return meta;
};
