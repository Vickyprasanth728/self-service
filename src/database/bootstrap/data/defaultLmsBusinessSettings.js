import { DEFAULT_NCIP_MESSAGE_SETTINGS } from "./defaultNcipMessageSettings.js";
import { DEFAULT_EGRANTALAYA_SETTINGS } from "./defaultEgrantalayaSettings.js";

/**
 * Default businesssettings rows for fresh DB setup (fixed ids 1–57).
 * Roots → Settings children → SIP children → NCIP transport → NCIP message keys → EGRANTALAYA.
 */
export const SETTINGS_ROOT = "Settings";
export const SIP_GROUP = "SIP";
export const NCIP_GROUP = "NCIP";
export const EGRANTALAYA_GROUP = "EGRANTALAYA";

/** Ids inserted in dependency order for bulk batches (roots → Settings children → SIP children → NCIP children → EGRANTALAYA). */
export const FIXED_BUSINESS_SETTINGS_INSERT_BATCHES = [
  [
    { id: 1, name: "Settings", value: "Settings", data_type: "string", options: null, parent_id: null },
    { id: 6, name: "SIP", value: "", data_type: "string", options: null, parent_id: null },
    { id: 14, name: "NCIP", value: "", data_type: "string", options: null, parent_id: null },
    { id: 47, name: "EGRANTALAYA", value: "", data_type: "string", options: null, parent_id: null }
  ],
  [
    {
      id: 2,
      name: "LogoPath",
      value: "LogoPath",
      data_type: "string",
      options: null,
      parent_id: 1
    },
    {
      id: 3,
      name: "Reader_ip",
      value: "192.168.1.39:8181",
      data_type: "string",
      options: null,
      parent_id: 1
    },
    {
      id: 4,
      name: "Errordisplaytime",
      value: "10000",
      data_type: "number",
      options: null,
      parent_id: 1
    },
    {
      id: 5,
      name: "Institutename",
      value: "Testing Srm",
      data_type: "string",
      options: null,
      parent_id: 1
    },
    {
      id: 21,
      name: "communicationType",
      value: "NCIP",
      data_type: "string",
      options: null,
      parent_id: 1
    },
    {
      id: 19,
      name: "Book_details_timeout",
      value: "122",
      data_type: "number",
      options: null,
      parent_id: 1
    },
    {
      id: 20,
      name: "card_tag_prefix",
      value: "Cqr07",
      data_type: "string",
      options: null,
      parent_id: 1
    },
    {
      id: 54,
      name: "Block_Duplicate_Book_Uid",
      value: "false",
      data_type: "boolean",
      options: null,
      parent_id: 1
    },
    {
      id: 58,
      name: "Block_Duplicate_Card_Uid",
      value: "false",
      data_type: "boolean",
      options: null,
      parent_id: 1
    },
    {
      id: 55,
      name: "server_timeout",
      value: "20",
      data_type: "number",
      options: null,
      parent_id: 1
    },
    {
      id: 56,
      name: "db_log",
      value: "web",
      data_type: "string",
      options: null,
      parent_id: 1
    },
    {
      id: 57,
      name: "CENTRAL_ADMIN_API_URL",
      value: "",
      data_type: "string",
      options: null,
      parent_id: 1
    }
  ],
  [
    {
      id: 7,
      name: "sipHost",
      value: "157.173.222.158",
      data_type: "string",
      options: null,
      parent_id: 6
    },
    {
      id: 8,
      name: "sipPort",
      value: "6001",
      data_type: "number",
      options: null,
      parent_id: 6
    },
    {
      id: 9,
      name: "sipUsername",
      value: "SIP1",
      data_type: "string",
      options: null,
      parent_id: 6
    },
    {
      id: 10,
      name: "sipPassword",
      value: "SIP1",
      data_type: "string",
      options: null,
      parent_id: 6
    },
    {
      id: 11,
      name: "sipTimeoutMs",
      value: "3000",
      data_type: "number",
      options: null,
      parent_id: 6
    },
    {
      id: 12,
      name: "sipRetryLimit",
      value: "2",
      data_type: "number",
      options: null,
      parent_id: 6
    },
    {
      id: 13,
      name: "sipChecksumEnabled",
      value: "false",
      data_type: "boolean",
      options: null,
      parent_id: 6
    }
  ],
  [
    {
      id: 15,
      name: "ncipHost",
      value: "http://4.240.75.221:3011",
      data_type: "string",
      options: null,
      parent_id: 14
    },
    {
      id: 16,
      name: "ncipPort",
      value: "3011",
      data_type: "number",
      options: null,
      parent_id: 14
    },
    {
      id: 17,
      name: "ncipTimeoutMs",
      value: "10000",
      data_type: "number",
      options: null,
      parent_id: 14
    },
    {
      id: 18,
      name: "ncipRetryLimit",
      value: "2",
      data_type: "number",
      options: null,
      parent_id: 14
    }
  ],
  DEFAULT_NCIP_MESSAGE_SETTINGS,
  DEFAULT_EGRANTALAYA_SETTINGS.filter((row) => row.name !== "EGRANTALAYA")
];

/** Flattened for seeder down / name lists. */
export const DEFAULT_LMS_BUSINESS_SETTINGS = FIXED_BUSINESS_SETTINGS_INSERT_BATCHES.flat().map(
  ({ id, name, value, data_type, options, parent_id }) => ({
    id,
    name,
    value,
    data_type,
    options,
    parent_id
  })
);

export const FIXED_BUSINESS_SETTINGS_IDS = DEFAULT_LMS_BUSINESS_SETTINGS.map((r) => r.id);

/** Leaf setting names for terminal-level businessinstitute defaults. */
export const LMS_BUSINESS_SETTING_NAMES = DEFAULT_LMS_BUSINESS_SETTINGS.filter(
  (row) => ![SETTINGS_ROOT, SIP_GROUP, NCIP_GROUP, EGRANTALAYA_GROUP].includes(row.name)
).map((row) => row.name);
