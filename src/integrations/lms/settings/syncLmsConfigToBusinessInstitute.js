import { BusinessInstitute, BusinessSetting, LmsConfig, Terminal } from "../../../models/index.js";
import { COMMUNICATION_TYPE_KEY, LMS_TRANSPORT_SETTING_KEYS } from "./lmsSettingKeys.js";

/** Sync transport hosts/ports only; communicationType is controlled via businessinstitute. */
const LMS_CONFIG_SYNC_KEYS = LMS_TRANSPORT_SETTING_KEYS.filter(
  (key) => key !== COMMUNICATION_TYPE_KEY
);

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
 * Merges legacy lmsconfig rows into businessinstitute overrides per terminal.
 * When both SIP and NCIP rows exist for an institute, transport fields for both
 * protocols are copied. communicationType is not overwritten here.
 */
export const syncLmsConfigToBusinessInstitute = async ({ transaction } = {}) => {
  const settings = await BusinessSetting.findAll({
    where: { status: true, name: LMS_CONFIG_SYNC_KEYS },
    attributes: ["id", "name", "value"],
    transaction
  });
  if (!settings.length) {
    return { updated: 0 };
  }

  const settingByName = new Map(settings.map((row) => [row.name, row]));
  const lmsRows = await LmsConfig.findAll({ where: { status: true }, transaction });
  if (!lmsRows.length) {
    return { updated: 0 };
  }

  const terminals = await Terminal.findAll({
    where: { status: true },
    attributes: ["id", "institute_id"],
    transaction
  });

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

  let updated = 0;
  const now = new Date();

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

    for (const terminal of instituteTerminals) {
      for (const [name, value] of Object.entries(valueMap)) {
        const setting = settingByName.get(name);
        if (!setting) {
          continue;
        }

        const [mapping, created] = await BusinessInstitute.findOrCreate({
          where: {
            business_id: setting.id,
            institute_id: instituteId,
            terminal_id: terminal.id
          },
          defaults: {
            value: String(value),
            createdat: now,
            lastmodifiedat: now,
            createdby: 1,
            lastmodifiedby: 1
          },
          transaction
        });

        if (!created) {
          await mapping.update(
            {
              value: String(value),
              lastmodifiedat: now,
              lastmodifiedby: 1
            },
            { transaction }
          );
        }
        updated += 1;
      }
    }
  }

  return { updated };
};
