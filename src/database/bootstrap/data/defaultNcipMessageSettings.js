const NCIP_PARENT_ID = 14;

const NCIP_SCHEME_SYSTEM = "http://www.niso.org/ncip/v1/schemas/systemid";
const NCIP_SCHEME_AGENCY = "http://www.niso.org/ncip/v1/schemas/agencyid";

/** NCIP XML template keys (parent: NCIP group id 14). Seeded into businesssettings + businessinstitute. */
export const DEFAULT_NCIP_MESSAGE_SETTINGS = [
  { id: 22, name: "fromSystemId", value: "SELFSERVICE", data_type: "string", options: null, parent_id: NCIP_PARENT_ID },
  {
    id: 23,
    name: "fromSystemScheme",
    value: NCIP_SCHEME_SYSTEM,
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  { id: 24, name: "fromAgencyId", value: "MAIN", data_type: "string", options: null, parent_id: NCIP_PARENT_ID },
  {
    id: 25,
    name: "fromAgencyScheme",
    value: NCIP_SCHEME_AGENCY,
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  { id: 26, name: "toSystemId", value: "KOHA", data_type: "string", options: null, parent_id: NCIP_PARENT_ID },
  {
    id: 27,
    name: "toSystemScheme",
    value: NCIP_SCHEME_SYSTEM,
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  { id: 28, name: "toAgencyId", value: "MAIN", data_type: "string", options: null, parent_id: NCIP_PARENT_ID },
  {
    id: 29,
    name: "toAgencyScheme",
    value: NCIP_SCHEME_AGENCY,
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 30,
    name: "userAgencyScheme",
    value: NCIP_SCHEME_AGENCY,
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 31,
    name: "itemAgencyId",
    value: "MAIN",
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 32,
    name: "itemAgencyScheme",
    value: NCIP_SCHEME_AGENCY,
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 33,
    name: "loanedItemsDesired",
    value: "1",
    data_type: "boolean",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 34,
    name: "userFiscalAccountDesired",
    value: "0",
    data_type: "boolean",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 35,
    name: "itemUseRestrictionTypeDesired",
    value: "0",
    data_type: "boolean",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 36,
    name: "circulationStatusDesired",
    value: "1",
    data_type: "boolean",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 37,
    name: "bibliographicDescriptionDesired",
    value: "1",
    data_type: "boolean",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 38,
    name: "feeAcknowledged",
    value: "0",
    data_type: "boolean",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 39,
    name: "overrideBlock",
    value: "0",
    data_type: "boolean",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 40,
    name: "allowLoan",
    value: "1",
    data_type: "boolean",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 41,
    name: "userElementTypes",
    value: "",
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 42,
    name: "itemElementTypes",
    value: "",
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 43,
    name: "requestId",
    value: "",
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 44,
    name: "desiredDueDate",
    value: "",
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 45,
    name: "returnDate",
    value: "",
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  },
  {
    id: 46,
    name: "checkInNote",
    value: "",
    data_type: "string",
    options: null,
    parent_id: NCIP_PARENT_ID
  }
];

export const NCIP_MESSAGE_SETTING_NAMES = DEFAULT_NCIP_MESSAGE_SETTINGS.map((row) => row.name);
