import { Op } from "sequelize";
import { logger } from "../../../config/logger.js";
import { SecondaryTagging } from "../../uid/models/secondaryTagging.js";

/**
 * Preserve index alignment with itemid / results.
 * Empty uid or itemid entries stay in place and evaluate as non-duplicate.
 */
export const normalizeBookMappings = (bookMappings) => {
  if (!Array.isArray(bookMappings) || bookMappings.length === 0) {
    return [];
  }
  return bookMappings.map((entry) => ({
    uid: String(entry?.uid ?? "").trim(),
    itemid: String(entry?.itemid ?? "").trim()
  }));
};

export const isBookUidDuplicate = (existingTagnumber, existingUid, uid, itemid) =>
  (existingTagnumber !== undefined && existingTagnumber !== itemid) ||
  (existingUid !== undefined && existingUid !== uid);

/**
 * Two-way RFID UID ↔ barcode conflict check against secondary ICS tagging (type=book).
 * Scoped to institute_id. Soft-fails (all false) if secondary DB is unavailable.
 */
export const resolveBookDuplicateFlags = async (instituteId, mappings) => {
  const flags = mappings.map(() => false);
  if (!mappings.length) {
    return flags;
  }

  if (!SecondaryTagging) {
    logger.warn("Book duplication check skipped: secondary DB (DB_*1) is not configured");
    return flags;
  }

  const validIndexes = [];
  for (let i = 0; i < mappings.length; i += 1) {
    const { uid, itemid } = mappings[i];
    if (uid && itemid) {
      validIndexes.push(i);
    }
  }
  if (!validIndexes.length) {
    return flags;
  }

  const uids = [...new Set(validIndexes.map((i) => mappings[i].uid))];
  const itemids = [...new Set(validIndexes.map((i) => mappings[i].itemid))];

  let rows;
  try {
    rows = await SecondaryTagging.findAll({
      where: {
        institute_id: instituteId,
        type: "book",
        [Op.or]: [{ uid: { [Op.in]: uids } }, { tagnumber: { [Op.in]: itemids } }]
      },
      attributes: ["uid", "tagnumber"]
    });
  } catch (error) {
    logger.warn("Book duplication tagging query failed; returning non-duplicate flags", {
      instituteId,
      error: error.message
    });
    return flags;
  }

  const tagnumberByUid = new Map();
  const uidByTagnumber = new Map();
  for (const row of rows) {
    const uid = String(row.uid ?? "").trim();
    const tagnumber = String(row.tagnumber ?? "").trim();
    if (uid) {
      tagnumberByUid.set(uid, tagnumber);
    }
    if (tagnumber) {
      uidByTagnumber.set(tagnumber, uid);
    }
  }

  for (const i of validIndexes) {
    const { uid, itemid } = mappings[i];
    flags[i] = isBookUidDuplicate(
      tagnumberByUid.has(uid) ? tagnumberByUid.get(uid) : undefined,
      uidByTagnumber.has(itemid) ? uidByTagnumber.get(itemid) : undefined,
      uid,
      itemid
    );
  }

  return flags;
};
