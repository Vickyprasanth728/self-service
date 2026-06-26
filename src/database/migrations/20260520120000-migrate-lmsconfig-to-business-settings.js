const LMS_TRANSPORT_SETTING_KEYS = [
  "communicationType",
  "sipHost",
  "sipPort",
  "sipUsername",
  "sipPassword",
  "sipTimeoutMs",
  "sipRetryLimit",
  "sipChecksumEnabled",
  "ncipHost",
  "ncipPort",
  "ncipTimeoutMs",
  "ncipRetryLimit"
];

const auditNow = () => new Date();

const sipFieldsFromLms = (lms) => ({
  sipHost: lms.host ?? "",
  sipPort: String(lms.port ?? ""),
  sipUsername: lms.username ?? "",
  sipPassword: lms.password ?? "",
  sipTimeoutMs: String(lms.timeout_ms ?? 3000),
  sipRetryLimit: String(lms.retry_limit ?? 2),
  sipChecksumEnabled: lms.checksum_enabled ? "true" : "false"
});

const ncipFieldsFromLms = (lms) => ({
  ncipHost: lms.host ?? "",
  ncipPort: String(lms.port ?? ""),
  ncipTimeoutMs: String(lms.timeout_ms ?? 10000),
  ncipRetryLimit: String(lms.retry_limit ?? 2)
});

/**
 * Copies legacy lmsconfig transport values into businessinstitute overrides.
 * Merges SIP and NCIP rows per institute when both exist.
 */
/** @type {import('sequelize-cli').Migration} */
export default {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;

    const [settings] = await sequelize.query(
      `SELECT id, name FROM businesssettings
       WHERE name IN (${LMS_TRANSPORT_SETTING_KEYS.map(() => "?").join(",")})`,
      { replacements: LMS_TRANSPORT_SETTING_KEYS }
    );
    if (!settings.length) {
      return;
    }

    const settingIdByName = new Map(settings.map((row) => [row.name, Number(row.id)]));

    const [lmsRows] = await sequelize.query("SELECT * FROM lmsconfig WHERE status = 1");
    if (!lmsRows.length) {
      return;
    }

    const [terminals] = await sequelize.query(
      "SELECT id, institute_id FROM terminal WHERE status = 1"
    );

    const byInstitute = new Map();
    for (const lms of lmsRows) {
      const instituteId = Number(lms.institute_id);
      if (!byInstitute.has(instituteId)) {
        byInstitute.set(instituteId, { sip: null, ncip: null });
      }
      const bucket = byInstitute.get(instituteId);
      const type = String(lms.communication_type ?? "SIP").toUpperCase();
      if (type === "NCIP") {
        bucket.ncip = lms;
      } else {
        bucket.sip = lms;
      }
    }

    const now = auditNow();

    for (const [instituteId, { sip, ncip }] of byInstitute) {
      const instituteTerminals = terminals.filter((t) => Number(t.institute_id) === instituteId);
      if (!instituteTerminals.length) {
        continue;
      }

      const valueMap = {};
      if (sip) {
        Object.assign(valueMap, sipFieldsFromLms(sip));
      }
      if (ncip) {
        Object.assign(valueMap, ncipFieldsFromLms(ncip));
      }
      valueMap.communicationType = ncip && !sip ? "NCIP" : "SIP";

      for (const terminal of instituteTerminals) {
        for (const [name, value] of Object.entries(valueMap)) {
          const businessId = settingIdByName.get(name);
          if (!businessId) {
            continue;
          }

          const [existing] = await sequelize.query(
            `SELECT id FROM businessinstitute
             WHERE business_id = ? AND institute_id = ? AND terminal_id = ?
             LIMIT 1`,
            { replacements: [businessId, instituteId, terminal.id] }
          );

          if (existing.length) {
            await sequelize.query(
              `UPDATE businessinstitute
               SET value = ?, lastmodifiedat = ?, lastmodifiedby = 1
               WHERE id = ?`,
              { replacements: [value, now, existing[0].id] }
            );
          } else {
            await sequelize.query(
              `INSERT INTO businessinstitute
               (business_id, institute_id, terminal_id, value, createdat, lastmodifiedat, createdby, lastmodifiedby)
               VALUES (?, ?, ?, ?, ?, ?, 1, 1)`,
              { replacements: [businessId, instituteId, terminal.id, value, now, now] }
            );
          }
        }
      }
    }
  },

  async down() {
    // Data migration — no automatic rollback.
  }
};
