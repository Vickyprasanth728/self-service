import { XMLParser, XMLValidator } from "fast-xml-parser";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

const parser = new XMLParser({
  ignoreAttributes: false,
  parseTagValue: false,
  trimValues: true,
  removeNSPrefix: true
});

const asArray = (value) => (Array.isArray(value) ? value : value ? [value] : []);

const textValue = (value) => {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value).trim();
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const text = textValue(item);
      if (text) {
        return text;
      }
    }
    return "";
  }
  if (typeof value === "object") {
    if ("#text" in value) {
      return textValue(value["#text"]);
    }
    if ("value" in value) {
      return textValue(value.value);
    }
  }
  return "";
};

const firstText = (...values) => {
  for (const value of values) {
    const text = textValue(value);
    if (text) {
      return text;
    }
  }
  return "";
};

const findFirstMatchingValue = (node, matcher) => {
  if (!node) {
    return "";
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      const text = findFirstMatchingValue(item, matcher);
      if (text) {
        return text;
      }
    }
    return "";
  }
  if (typeof node !== "object") {
    return "";
  }

  for (const [key, value] of Object.entries(node)) {
    if (matcher(key)) {
      const text = textValue(value);
      if (text) {
        return text;
      }
    }
  }

  for (const value of Object.values(node)) {
    const text = findFirstMatchingValue(value, matcher);
    if (text) {
      return text;
    }
  }

  return "";
};

const extractItemId = (responseNode) =>
  firstText(
    responseNode?.ItemId?.ItemIdentifierValue,
    responseNode?.UniqueItemId?.ItemIdentifierValue,
    responseNode?.ItemIdentifierValue
  );

const extractAgencyId = (responseNode) =>
  firstText(
    responseNode?.ResponseHeader?.FromAgencyId?.AgencyId,
    responseNode?.ResponseHeader?.ToAgencyId?.AgencyId,
    responseNode?.ItemId?.AgencyId,
    responseNode?.UniqueItemId?.AgencyId
  );

const extractCurrentBorrowerId = (responseNode) =>
  firstText(
    responseNode?.ItemTransaction?.CurrentBorrower?.UserId?.UserIdentifierValue,
    responseNode?.ItemOptionalFields?.ItemTransaction?.CurrentBorrower?.UserId?.UserIdentifierValue,
    responseNode?.CurrentBorrower?.UserId?.UserIdentifierValue
  );

const extractTitle = (node) =>
  firstText(
    node?.Title,
    node?.ItemOptionalFields?.Title,
    node?.ItemOptionalFields?.BibliographicDescription?.Title,
    node?.ItemOptionalFields?.BibliographicDescription?.TitleStatement?.Title,
    node?.ItemOptionalFields?.BibliographicDescription?.MainTitle,
    node?.ItemOptionalFields?.Ext?.Title,
    node?.BibliographicDescription?.Title,
    node?.BibliographicDescription?.TitleStatement?.Title,
    node?.BibliographicDescription?.MainTitle,
    node?.Ext?.Title
  ) ||
  findFirstMatchingValue(node?.ItemOptionalFields?.BibliographicDescription, (key) => /title$/i.test(key)) ||
  findFirstMatchingValue(node?.ItemOptionalFields?.Ext, (key) => /title$/i.test(key)) ||
  findFirstMatchingValue(node?.BibliographicDescription, (key) => /title$/i.test(key));

const fullName = (nameInfo) => {
  const structured =
    nameInfo?.PersonalNameInformation?.StructuredPersonalUserName ||
    nameInfo?.StructuredPersonalUserName;
  const parts = [
    structured?.GivenName,
    structured?.MiddleName,
    structured?.Surname
  ].filter(Boolean);
  return parts.join(" ").trim();
};

const extractProblems = (responseNode) =>
  asArray(responseNode?.Problem).map((problem) => ({
    type:
      problem?.ProblemType?.value ||
      problem?.ProblemType ||
      problem?.ProblemElement ||
      "Problem",
    detail:
      problem?.ProblemDetail ||
      problem?.ProblemValue ||
      problem?.ProblemElement ||
      "NCIP problem returned"
  }));

/** Matches SIP lookupuser invalid-patron response message. */
export const LOOKUP_USER_INVALID_CARD_MESSAGE = "Invalid cardnumber";

export const buildLookupUserFailure = (message = LOOKUP_USER_INVALID_CARD_MESSAGE) => ({
  status: false,
  message,
  patronid: "",
  name: "",
  department: "",
  email: "",
  mobile: "",
  photo: null,
  fine: "0",
  limit: "0",
  loaneditemscount: "0",
  loaneditems: [],
  overdueitemscount: "0",
  overdueitems: []
});

const isUnknownUserProblem = (problems) =>
  problems.some((problem) => {
    const text = `${problem.type ?? ""} ${problem.detail ?? ""}`.toLowerCase();
    return (
      text.includes("unknown user") ||
      text.includes("unkown user") ||
      text.includes("user is not known") ||
      text.includes("user not known")
    );
  });

const ensureValidXml = (xml) => {
  const validation = XMLValidator.validate(xml);
  if (validation !== true) {
    throw new AppError({
      statusCode: 502,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: `Invalid NCIP response XML: ${validation.err?.msg || "XML validation failed"}`
    });
  }
};

const parseXml = (xml) => {
  if (!xml || !String(xml).trim()) {
    throw new AppError({
      statusCode: 502,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: "NCIP response XML is empty"
    });
  }
  ensureValidXml(xml);
  return parser.parse(xml);
};

export const parseLookupUserResponse = (xml) => {
  const parsed = parseXml(xml);
  const responseNode = parsed?.NCIPMessage?.LookupUserResponse;
  if (!responseNode) {
    throw new AppError({
      statusCode: 502,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: "Invalid NCIP LookupUserResponse payload"
    });
  }

  const problems = extractProblems(responseNode);
  if (problems.length) {
    if (isUnknownUserProblem(problems)) {
      return buildLookupUserFailure();
    }
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: problems[0].detail,
      errors: problems
    });
  }

  const optionalFields = responseNode?.UserOptionalFields || {};
  const loanedItemRows = asArray(responseNode?.LoanedItem).map((item) => ({
    itemid: extractItemId(item),
    title: extractTitle(item),
    duedate: item?.DateDue || "",
    fine: "0"
  }));

  const overdueItems = loanedItemRows.filter((row) => row.duedate && new Date(row.duedate) < new Date());
  const fiscalAccounts = asArray(responseNode?.UserFiscalAccount || optionalFields?.UserFiscalAccount);
  const fineTotal = fiscalAccounts.reduce((sum, account) => {
    const value = Number(
      account?.AccruedFee?.MonetaryValue ??
        account?.Amount?.MonetaryValue ??
        account?.AccountBalance?.MonetaryValue ??
        0
    );
    return sum + (Number.isFinite(value) ? value : 0);
  }, 0);

  const electronicAddresses = asArray(optionalFields?.UserAddressInformation).flatMap((address) =>
    asArray(address?.ElectronicAddress)
  );
  const email =
    electronicAddresses.find((item) =>
      String(item?.ElectronicAddressType || "").toLowerCase().includes("mail")
    )?.ElectronicAddressData || "";
  const mobile =
    electronicAddresses.find((item) =>
      String(item?.ElectronicAddressType || "").toLowerCase().includes("phone")
    )?.ElectronicAddressData || "";

  return {
    status: true,
    patronid:
      responseNode?.UserId?.UserIdentifierValue ||
      responseNode?.UserOptionalFields?.UserId?.UserIdentifierValue ||
      "",
    name: fullName(optionalFields?.NameInformation) || "",
    department: optionalFields?.UserAddressInformation?.OrganizationName || "",
    email,
    mobile,
    photo: optionalFields?.UserImage?.ImageData || null,
    fine: String(fineTotal || 0),
    limit: String(optionalFields?.UserPrivilege?.LoanLimit || 0),
    loaneditemscount: String(loanedItemRows.length),
    loaneditems: loanedItemRows,
    overdueitemscount: String(overdueItems.length),
    overdueitems: overdueItems
  };
};

const isUnknownItemProblem = (problems) =>
  problems.some((problem) => {
    const text = `${problem.type ?? ""} ${problem.detail ?? ""}`.toLowerCase();
    return text.includes("unknown item") || text.includes("item is not known") || text.includes("not known");
  });

export const parseLookupItemResponse = (xml, requestedItemId = "") => {
  const parsed = parseXml(xml);
  const responseNode = parsed?.NCIPMessage?.LookupItemResponse;
  if (!responseNode) {
    throw new AppError({
      statusCode: 502,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: "Invalid NCIP LookupItemResponse payload"
    });
  }

  const problems = extractProblems(responseNode);
  const itemid = extractItemId(responseNode) || String(requestedItemId ?? "").trim();
  const title = extractTitle(responseNode);

  if (problems.length) {
    return {
      found: false,
      itemid,
      title: "",
      agencyid: extractAgencyId(responseNode),
      currentBorrowerId: extractCurrentBorrowerId(responseNode),
      problems,
      unknownItem: isUnknownItemProblem(problems)
    };
  }

  if (!title && !itemid) {
    return {
      found: false,
      itemid: String(requestedItemId ?? "").trim(),
      title: "",
      agencyid: extractAgencyId(responseNode),
      currentBorrowerId: extractCurrentBorrowerId(responseNode),
      problems: [],
      unknownItem: true
    };
  }

  return {
    found: true,
    itemid,
    title,
    agencyid: extractAgencyId(responseNode),
    currentBorrowerId: extractCurrentBorrowerId(responseNode),
    problems: [],
    unknownItem: false
  };
};

const parseItemOperationResponse = (xml, responseName) => {
  const parsed = parseXml(xml);
  const responseNode = parsed?.NCIPMessage?.[responseName];
  if (!responseNode) {
    throw new AppError({
      statusCode: 502,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: `Invalid NCIP ${responseName} payload`
    });
  }

  const problems = extractProblems(responseNode);
  const itemId = extractItemId(responseNode);
  const title = extractTitle(responseNode);

  return {
    ok: problems.length === 0,
    problems,
    patronid: firstText(responseNode?.UserId?.UserIdentifierValue),
    name:
      fullName(responseNode?.UserOptionalFields?.NameInformation) ||
      firstText(responseNode?.UserOptionalFields?.Name),
    itemid: itemId,
    title,
    agencyid: extractAgencyId(responseNode),
    duedate: firstText(
      responseNode?.DateDue,
      responseNode?.Loan?.DateDue,
      responseNode?.ItemOptionalFields?.DateDue
    ),
    fine: String(
      responseNode?.ItemOptionalFields?.ItemUseRestrictionType ||
        responseNode?.UserFiscalAccount?.AccruedFee?.MonetaryValue ||
        0
    )
  };
};

export const parseCheckinResponse = (xml) => parseItemOperationResponse(xml, "CheckInItemResponse");
export const parseCheckoutResponse = (xml) => parseItemOperationResponse(xml, "CheckOutItemResponse");
export const parseRenewResponse = (xml) => parseItemOperationResponse(xml, "RenewItemResponse");
