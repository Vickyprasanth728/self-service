import * as patronService from "../services/patron.service.js";
import { success, error } from "../utils/response.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_PATTERN = /^\d{10}$/;

function validateContactFields({ email, mobile_no }) {
  if (email != null && String(email).trim() !== "") {
    if (!EMAIL_PATTERN.test(String(email).trim())) {
      return "email must be a valid email format";
    }
  }

  if (mobile_no != null && String(mobile_no).trim() !== "") {
    if (!MOBILE_PATTERN.test(String(mobile_no).trim())) {
      return "mobile_no must be exactly 10 digits";
    }
  }

  return null;
}

function duplicateMessage(err) {
  if (err instanceof patronService.DuplicatePatronError || err?.name === "DuplicatePatronError") {
    return err.message;
  }

  const sqlMessage = String(err?.parent?.sqlMessage || err?.sqlMessage || err?.message || "");
  if (sqlMessage.includes("uk_patron_email_institute")) {
    return "Email already exists for this institute";
  }
  if (sqlMessage.includes("uk_patron_mobile_institute")) {
    return "Mobile number already exists for this institute";
  }
  return "Patron ID already exists for this institute";
}

function isDuplicateError(err) {
  return (
    err instanceof patronService.DuplicatePatronError ||
    err?.name === "DuplicatePatronError" ||
    err?.parent?.code === "ER_DUP_ENTRY" ||
    err?.code === "ER_DUP_ENTRY"
  );
}

export async function list(req, res) {
  const data = await patronService.listPatrons(req.query);
  return success(res, data);
}

export async function getOne(req, res) {
  const patron = await patronService.getPatronById(req.params.id);
  if (!patron) return error(res, "Patron not found", 404);
  return success(res, patron);
}

export async function create(req, res) {
  const { patron_id, institute_id, terminal_id, status, name, mobile_no, email } = req.body;

  if (!patron_id || institute_id == null || terminal_id == null || !status || !name) {
    return error(
      res,
      "patron_id, institute_id, terminal_id, status, and name are required",
      400
    );
  }

  if (!["active", "inactive"].includes(status)) {
    return error(res, "status must be active or inactive", 400);
  }

  const contactError = validateContactFields({ email, mobile_no });
  if (contactError) return error(res, contactError, 400);

  try {
    const patron = await patronService.createPatron(
      {
        patron_id,
        institute_id,
        terminal_id,
        status,
        name,
        mobile_no,
        email
      },
      req.auth?.userid ?? null
    );
    return success(res, patron, "Patron created", 201);
  } catch (err) {
    if (isDuplicateError(err)) {
      return error(res, duplicateMessage(err), 409);
    }
    throw err;
  }
}

export async function update(req, res) {
  const existing = await patronService.getPatronById(req.params.id);
  if (!existing) return error(res, "Patron not found", 404);

  if (req.body.status && !["active", "inactive"].includes(req.body.status)) {
    return error(res, "status must be active or inactive", 400);
  }

  const contactError = validateContactFields({
    email: req.body.email,
    mobile_no: req.body.mobile_no
  });
  if (contactError) return error(res, contactError, 400);

  try {
    const patron = await patronService.updatePatron(
      req.params.id,
      req.body,
      req.auth?.userid ?? null
    );
    return success(res, patron, "Patron updated");
  } catch (err) {
    if (isDuplicateError(err)) {
      return error(res, duplicateMessage(err), 409);
    }
    throw err;
  }
}

export async function remove(req, res) {
  try {
    const result = await patronService.deletePatrons(req.params.id);
    const message =
      result.count === 1 ? "Patron deleted" : `${result.count} patrons deleted`;
    return success(res, result, message);
  } catch (err) {
    if (err instanceof patronService.PatronValidationError || err?.name === "PatronValidationError") {
      return error(res, err.message, 400);
    }
    if (err instanceof patronService.PatronNotFoundError || err?.name === "PatronNotFoundError") {
      return error(res, err.message, 404);
    }
    throw err;
  }
}
