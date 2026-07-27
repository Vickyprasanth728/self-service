/** EGRANTALAYA SOAP transport keys (parent: EGRANTALAYA group id 47). */
export const EGRANTALAYA_GROUP_ID = 47;

export const DEFAULT_EGRANTALAYA_SETTINGS = [
  {
    id: 47,
    name: "EGRANTALAYA",
    value: "",
    data_type: "string",
    options: null,
    parent_id: null
  },
  {
    id: 48,
    name: "egrantalayaHost",
    value: "",
    data_type: "string",
    options: null,
    parent_id: EGRANTALAYA_GROUP_ID
  },
  {
    id: 49,
    name: "egrantalayaUsername",
    value: "",
    data_type: "string",
    options: null,
    parent_id: EGRANTALAYA_GROUP_ID
  },
  {
    id: 50,
    name: "egrantalayaPassword",
    value: "",
    data_type: "string",
    options: null,
    parent_id: EGRANTALAYA_GROUP_ID
  },
  {
    id: 51,
    name: "egrantalayaCluster",
    value: "",
    data_type: "string",
    options: null,
    parent_id: EGRANTALAYA_GROUP_ID
  },
  {
    id: 52,
    name: "egrantalayaAgencyCode",
    value: "",
    data_type: "string",
    options: null,
    parent_id: EGRANTALAYA_GROUP_ID
  },
  {
    id: 53,
    name: "egrantalayaTimeoutMs",
    value: "20000",
    data_type: "number",
    options: null,
    parent_id: EGRANTALAYA_GROUP_ID
  }
];

export const EGRANTALAYA_SETTING_NAMES = DEFAULT_EGRANTALAYA_SETTINGS.filter(
  (row) => row.name !== "EGRANTALAYA"
).map((row) => row.name);
