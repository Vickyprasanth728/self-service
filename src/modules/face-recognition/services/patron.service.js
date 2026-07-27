let query = async () => {
  throw new Error("Patron service not initialized. Call initPatronService({ query }) first.");
};

/**
 * @param {{ query: Function }} options
 */
export function initPatronService(options = {}) {
  if (typeof options.query !== "function") {
    throw new Error("initPatronService requires a query(sql, params) function");
  }
  query = options.query;
}

function toBool(value) {
  return value === true || value === 1 || value === "1";
}

function normalizePatron(row) {
  if (!row) return null;
  return {
    ...row,
    face_enrolled: toBool(row.face_enrolled)
  };
}

function normalizeOptional(value) {
  if (value == null) return null;
  const trimmed = String(value).trim();
  return trimmed === "" ? null : trimmed;
}

export class DuplicatePatronError extends Error {
  constructor(message) {
    super(message);
    this.name = "DuplicatePatronError";
  }
}

async function assertUniqueFields({ id = null, patron_id, institute_id, email, mobile_no }) {
  const exclude = id != null ? " AND id <> ?" : "";

  const patronParams = [patron_id, institute_id];
  if (id != null) patronParams.push(id);
  const patronRows = await query(
    `SELECT id FROM patrons WHERE patron_id = ? AND institute_id = ?${exclude} LIMIT 1`,
    patronParams
  );
  if (patronRows?.length) {
    throw new DuplicatePatronError("Patron ID already exists for this institute");
  }

  if (email) {
    const emailParams = [email, institute_id];
    if (id != null) emailParams.push(id);
    const emailRows = await query(
      `SELECT id FROM patrons WHERE email = ? AND institute_id = ?${exclude} LIMIT 1`,
      emailParams
    );
    if (emailRows?.length) {
      throw new DuplicatePatronError("Email already exists for this institute");
    }
  }

  if (mobile_no) {
    const mobileParams = [mobile_no, institute_id];
    if (id != null) mobileParams.push(id);
    const mobileRows = await query(
      `SELECT id FROM patrons WHERE mobile_no = ? AND institute_id = ?${exclude} LIMIT 1`,
      mobileParams
    );
    if (mobileRows?.length) {
      throw new DuplicatePatronError("Mobile number already exists for this institute");
    }
  }
}

const PATRON_SELECT = `SELECT p.id, p.patron_id, p.institute_id, p.terminal_id, p.name, p.mobile_no, p.email, p.status,
            p.createdat, p.lastmodifiedat, p.createdby, p.lastmodifiedby,
            (SELECT COUNT(*) FROM patron_faces pf WHERE pf.patron_id = p.id) > 0 AS face_enrolled,
            (SELECT pf.face_image FROM patron_faces pf WHERE pf.patron_id = p.id
             ORDER BY pf.id DESC LIMIT 1) AS face_image
     FROM patrons p`;

export async function listPatrons({
  search,
  status,
  institute_id,
  terminal_id,
  page = 1,
  limit = 20
} = {}) {
  const safePage = Math.max(Number(page) || 1, 1);
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 200);
  const offset = (safePage - 1) * safeLimit;

  let where = "WHERE 1=1";
  const params = [];

  if (search) {
    where += " AND (p.name LIKE ? OR p.patron_id LIKE ? OR p.email LIKE ? OR p.mobile_no LIKE ?)";
    const term = `%${search}%`;
    params.push(term, term, term, term);
  }

  if (status) {
    where += " AND p.status = ?";
    params.push(status);
  }

  if (institute_id != null && institute_id !== "") {
    where += " AND p.institute_id = ?";
    params.push(institute_id);
  }

  if (terminal_id != null && terminal_id !== "") {
    where += " AND p.terminal_id = ?";
    params.push(terminal_id);
  }

  const patrons = await query(
    `${PATRON_SELECT} ${where}
     ORDER BY p.createdat DESC LIMIT ${safeLimit} OFFSET ${offset}`,
    params
  );

  const countRows = await query(`SELECT COUNT(*) AS total FROM patrons p ${where}`, params);
  const total = Number(countRows?.[0]?.total) || 0;

  return {
    patrons: (patrons || []).map(normalizePatron),
    total,
    page: safePage,
    limit: safeLimit
  };
}

export async function getPatronById(id) {
  const rows = await query(`${PATRON_SELECT} WHERE p.id = ?`, [id]);
  return normalizePatron(rows?.[0] || null);
}

export async function getPatronByCode(patronId, instituteId = null) {
  if (instituteId != null && instituteId !== "") {
    const rows = await query(`SELECT * FROM patrons WHERE patron_id = ? AND institute_id = ?`, [
      patronId,
      instituteId
    ]);
    return rows?.[0] || null;
  }
  const rows = await query(`SELECT * FROM patrons WHERE patron_id = ?`, [patronId]);
  return rows?.[0] || null;
}

export async function createPatron(data, userId = null) {
  const email = normalizeOptional(data.email);
  const mobile_no = normalizeOptional(data.mobile_no);

  await assertUniqueFields({
    patron_id: data.patron_id,
    institute_id: data.institute_id,
    email,
    mobile_no
  });

  const now = new Date();
  const result = await query(
    `INSERT INTO patrons
      (patron_id, institute_id, terminal_id, name, mobile_no, email, status,
       createdat, lastmodifiedat, createdby, lastmodifiedby)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.patron_id,
      data.institute_id,
      data.terminal_id,
      data.name,
      mobile_no,
      email,
      data.status || "active",
      now,
      now,
      userId,
      userId
    ]
  );
  return getPatronById(result.insertId);
}

export async function updatePatron(id, data, userId = null) {
  const existing = await getPatronById(id);
  if (!existing) return null;

  const patron_id = data.patron_id ?? existing.patron_id;
  const institute_id = data.institute_id ?? existing.institute_id;
  const email =
    data.email !== undefined ? normalizeOptional(data.email) : normalizeOptional(existing.email);
  const mobile_no =
    data.mobile_no !== undefined
      ? normalizeOptional(data.mobile_no)
      : normalizeOptional(existing.mobile_no);

  await assertUniqueFields({ id, patron_id, institute_id, email, mobile_no });

  await query(
    `UPDATE patrons
     SET patron_id = ?, institute_id = ?, terminal_id = ?, name = ?, mobile_no = ?, email = ?, status = ?,
         lastmodifiedat = ?, lastmodifiedby = ?
     WHERE id = ?`,
    [
      patron_id,
      institute_id,
      data.terminal_id ?? existing.terminal_id,
      data.name ?? existing.name,
      mobile_no,
      email,
      data.status ?? existing.status,
      new Date(),
      userId,
      id
    ]
  );
  return getPatronById(id);
}

export class PatronNotFoundError extends Error {
  constructor(message = "Patron not found") {
    super(message);
    this.name = "PatronNotFoundError";
  }
}

export class PatronValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "PatronValidationError";
  }
}

function parseDeleteIds(rawId) {
  const parts = String(rawId ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  if (!parts.length) {
    throw new PatronValidationError("id is required");
  }

  const ids = [...new Set(parts.map((item) => Number(item)))];
  const invalid = ids.some((item) => !Number.isInteger(item) || item < 1);

  if (invalid) {
    throw new PatronValidationError(
      "Invalid id. Use a single id or comma-separated ids like 1,2,3,4"
    );
  }

  return ids;
}

/** Single: `5` | Multi: `1,2,3` — fails if any id is missing. */
export async function deletePatrons(rawId) {
  const ids = parseDeleteIds(rawId);
  const placeholders = ids.map(() => "?").join(",");

  const existing = await query(
    `SELECT id FROM patrons WHERE id IN (${placeholders})`,
    ids
  );
  const foundIds = new Set((existing || []).map((row) => Number(row.id)));
  const missing = ids.filter((id) => !foundIds.has(id));

  if (missing.length) {
    throw new PatronNotFoundError(
      ids.length === 1
        ? "Patron not found"
        : `One or more patron ids not found: ${missing.join(",")}`
    );
  }

  await query(`DELETE FROM patrons WHERE id IN (${placeholders})`, ids);
  return { ids, count: ids.length };
}

export async function deletePatron(id) {
  return deletePatrons(id);
}
