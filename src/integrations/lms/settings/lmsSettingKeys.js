/** Keys used for LMS transport resolution from businesssettings / businessinstitute. */

export const COMMUNICATION_TYPE_KEY = "communicationType";

export const SIP_SETTING_KEYS = [
  "sipHost",
  "sipPort",
  "sipUsername",
  "sipPassword",
  "sipTimeoutMs",
  "sipRetryLimit",
  "sipChecksumEnabled"
];

export const NCIP_TRANSPORT_KEYS = ["ncipHost", "ncipPort", "ncipTimeoutMs", "ncipRetryLimit"];

export const EGRANTALAYA_SETTING_KEYS = [
  "egrantalayaHost",
  "egrantalayaUsername",
  "egrantalayaPassword",
  "egrantalayaCluster",
  "egrantalayaAgencyCode",
  "egrantalayaTimeoutMs"
];

export const LMS_TRANSPORT_SETTING_KEYS = [
  COMMUNICATION_TYPE_KEY,
  ...SIP_SETTING_KEYS,
  ...NCIP_TRANSPORT_KEYS,
  ...EGRANTALAYA_SETTING_KEYS
];
