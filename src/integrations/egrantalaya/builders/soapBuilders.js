const escapeXml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

const wrapEnvelope = (username, password, bodyXml) =>
  `<?xml version="1.0" encoding="utf-8"?>` +
  `<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">` +
  `<soap:Header>` +
  `<RFIDUserDetails xmlns="http://tempuri.org/">` +
  `<userName>${escapeXml(username)}</userName>` +
  `<password>${escapeXml(password)}</password>` +
  `</RFIDUserDetails>` +
  `</soap:Header>` +
  `<soap:Body>${bodyXml}</soap:Body>` +
  `</soap:Envelope>`;

export const buildLookupUserSoap = ({ username, password, cluster, agencyCode, memberCode }) =>
  wrapEnvelope(
    username,
    password,
    `<LookupUser xmlns="http://tempuri.org/">` +
      `<Cluster>${escapeXml(cluster)}</Cluster>` +
      `<agencyCode>${escapeXml(agencyCode)}</agencyCode>` +
      `<memberCode>${escapeXml(memberCode)}</memberCode>` +
      `</LookupUser>`
  );

/** Element name Lookupitem (lowercase i) — required by eGranthalaya. */
export const buildLookupItemSoap = ({ username, password, cluster, agencyCode, itemCode }) =>
  wrapEnvelope(
    username,
    password,
    `<Lookupitem xmlns="http://tempuri.org/">` +
      `<Cluster>${escapeXml(cluster)}</Cluster>` +
      `<agencyCode>${escapeXml(agencyCode)}</agencyCode>` +
      `<itemCode>${escapeXml(itemCode)}</itemCode>` +
      `</Lookupitem>`
  );

export const buildCheckOutItemSoap = ({
  username,
  password,
  cluster,
  agencyCode,
  memberCode,
  itemCode
}) =>
  wrapEnvelope(
    username,
    password,
    `<CheckOutItem xmlns="http://tempuri.org/">` +
      `<Cluster>${escapeXml(cluster)}</Cluster>` +
      `<agencyCode>${escapeXml(agencyCode)}</agencyCode>` +
      `<memberCode>${escapeXml(memberCode)}</memberCode>` +
      `<itemCode>${escapeXml(itemCode)}</itemCode>` +
      `</CheckOutItem>`
  );

export const buildRenewItemSoap = ({
  username,
  password,
  cluster,
  agencyCode,
  memberCode,
  itemCode
}) =>
  wrapEnvelope(
    username,
    password,
    `<RenewItem xmlns="http://tempuri.org/">` +
      `<Cluster>${escapeXml(cluster)}</Cluster>` +
      `<agencyCode>${escapeXml(agencyCode)}</agencyCode>` +
      `<memberCode>${escapeXml(memberCode)}</memberCode>` +
      `<itemCode>${escapeXml(itemCode)}</itemCode>` +
      `</RenewItem>`
  );

/** CheckInItem repeats credentials in the body (ICS/.NET quirk). */
export const buildCheckInItemSoap = ({
  username,
  password,
  cluster,
  agencyCode,
  itemCode
}) =>
  wrapEnvelope(
    username,
    password,
    `<CheckInItem xmlns="http://tempuri.org/">` +
      `<userName>${escapeXml(username)}</userName>` +
      `<password>${escapeXml(password)}</password>` +
      `<Cluster>${escapeXml(cluster)}</Cluster>` +
      `<agencyCode>${escapeXml(agencyCode)}</agencyCode>` +
      `<itemCode>${escapeXml(itemCode)}</itemCode>` +
      `</CheckInItem>`
  );

export { escapeXml };
