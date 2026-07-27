import { Op } from "sequelize";
import { sequelizeSecondary } from "../../../config/database.js";
import { env } from "../../../config/env.js";
import { logger } from "../../../config/logger.js";
import { SecondaryTagging } from "../../uid/models/secondaryTagging.js";

/**
 * Accept a single object or an array of { uid, cardid }.
 * Empty uid/cardid entries stay in place and evaluate as non-duplicate.
 */
export const normalizeCardMappings = (cardMappings) => {
  if (cardMappings == null) {
    return [];
  }
  const list = Array.isArray(cardMappings) ? cardMappings : [cardMappings];
  if (!list.length) {
    return [];
  }
  return list.map((entry) => ({
    uid: String(entry?.uid ?? "").trim(),
    cardid: String(entry?.cardid ?? entry?.tagnumber ?? "").trim()
  }));
};

export const isCardUidDuplicate = (existingTagnumber, existingUid, uid, cardid) =>
  (existingTagnumber !== undefined && existingTagnumber !== cardid) ||
  (existingUid !== undefined && existingUid !== uid);

/**
 * Two-way RFID UID ↔ card number conflict check against secondary ICS DB_*1
 * (`new_ics_db`.tagging) with type="card" only — same DB path as lookupitemtitle books.
 * Soft-fails (all false) if secondary DB is unavailable. Does not touch primary DB or type=book.
 */
export const resolveCardDuplicateFlags = async (instituteId, mappings) => {
  const flags = mappings.map(() => false);
  if (!mappings.length) {
    return flags;
  }

  if (!sequelizeSecondary || !SecondaryTagging) {
    logger.warn(
      "Card duplication check skipped: secondary DB (DB_*1 / new_ics_db.tagging) is not configured"
    );
    return flags;
  }

  const validIndexes = [];
  for (let i = 0; i < mappings.length; i += 1) {
    const { uid, cardid } = mappings[i];
    if (uid && cardid) {
      validIndexes.push(i);
    }
  }
  if (!validIndexes.length) {
    return flags;
  }

  const uids = [...new Set(validIndexes.map((i) => mappings[i].uid))];
  const cardids = [...new Set(validIndexes.map((i) => mappings[i].cardid))];

  let rows;
  try {
    rows = await SecondaryTagging.findAll({
      where: {
        institute_id: instituteId,
        type: "card",
        [Op.or]: [{ uid: { [Op.in]: uids } }, { tagnumber: { [Op.in]: cardids } }]
      },
      attributes: ["uid", "tagnumber"]
    });
  } catch (error) {
    logger.warn("Card duplication tagging query failed; returning non-duplicate flags", {
      instituteId,
      database: env.db1?.database || "new_ics_db",
      error: error.message
    });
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

  for (const i of validIndexes) {
    const { uid, cardid } = mappings[i];
    flags[i] = isCardUidDuplicate(
      tagnumberByUid.get(uid),
      uidByTagnumber.get(cardid),
      uid,
      cardid
    );
  }

  return flags;
};
