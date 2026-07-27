import { Op } from "sequelize";
import { sequelizeSecondary } from "../../config/database.js";
import { logger } from "../../config/logger.js";
import { SecondaryTagging } from "../../modules/uid/models/secondaryTagging.js";

/**
 * Normalize bookMappings to index-aligned { uid, itemid } rows.
 * Empty uid/itemid entries are kept as nulls so pairing by index is preserved.
 */
export const normalizeBookMappings = (bookMappings) => {
  if (!Array.isArray(bookMappings) || bookMappings.length === 0) {
    return [];
  }

  return bookMappings.map((entry) => {
    if (!entry || typeof entry !== "object") {
      return { uid: "", itemid: "" };
    }
    return {
      uid: String(entry.uid ?? "").trim(),
      itemid: String(entry.itemid ?? "").trim()
    };
  });
};

export const isBookUidDuplicate = (existingTagnumber, existingUid, uid, itemid) =>
  (existingTagnumber !== undefined && existingTagnumber !== itemid) ||
  (existingUid !== undefined && existingUid !== uid);

/**
 * Two-way RFID↔barcode conflict check against secondary tagging (type=book).
 * Returns a boolean[] aligned with mappings by index.
 */
export const resolveBookDuplicateFlags = async (instituteId, mappings) => {
  const flags = mappings.map(() => false);

  if (!mappings.length) {
    return flags;
  }

  if (!sequelizeSecondary || !SecondaryTagging) {
    logger.warn("Book duplication check skipped: secondary DB (DB_*1) is not configured");
    return flags;
  }

  const uids = [...new Set(mappings.map((m) => m.uid).filter(Boolean))];
  const itemids = [...new Set(mappings.map((m) => m.itemid).filter(Boolean))];

  if (!uids.length && !itemids.length) {
    return flags;
  }

  const orClauses = [];
  if (uids.length) {
    orClauses.push({ uid: { [Op.in]: uids } });
  }
  if (itemids.length) {
    orClauses.push({ tagnumber: { [Op.in]: itemids } });
  }

  let rows = [];
  try {
    rows = await SecondaryTagging.findAll({
      where: {
        institute_id: instituteId,
        type: "book",
        [Op.or]: orClauses
      },
      attributes: ["uid", "tagnumber"]
    });
  } catch (error) {
    logger.error("Book duplication tagging query failed", { error: error.message });
    return flags;
  }

  const tagnumberByUid = new Map();
  const uidByTagnumber = new Map();
  for (const row of rows) {
    const uid = String(row.uid ?? "").trim();
    const tagnumber = String(row.tagnumber ?? "").trim();
    if (!uid || !tagnumber) {
      continue;
    }
    tagnumberByUid.set(uid, tagnumber);
    uidByTagnumber.set(tagnumber, uid);
  }

  return mappings.map((mapping) => {
    const { uid, itemid } = mapping;
    if (!uid || !itemid) {
      return false;
    }
    return isBookUidDuplicate(tagnumberByUid.get(uid), uidByTagnumber.get(itemid), uid, itemid);
  });
};
