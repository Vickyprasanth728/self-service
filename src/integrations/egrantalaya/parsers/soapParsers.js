import { XMLParser } from "fast-xml-parser";
import { formatDueDate } from "../../sip2/services/patronLoanService.js";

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

const toBool = (value) => {
  const text = textValue(value).toLowerCase();
  return text === "true" || text === "1" || text === "yes";
};

const deepFind = (node, predicate, depth = 0) => {
  if (!node || typeof node !== "object" || depth > 12) {
    return null;
  }
  if (predicate(node)) {
    return node;
  }
  for (const value of Object.values(node)) {
    if (value && typeof value === "object") {
      const found = deepFind(value, predicate, depth + 1);
      if (found) {
        return found;
      }
    }
  }
  return null;
};

const findResultNode = (parsed, ...keys) => {
  for (const key of keys) {
    const found = deepFind(parsed, (node) =>
      Object.prototype.hasOwnProperty.call(node, key)
    );
    if (found?.[key] !== undefined) {
      return found[key];
    }
  }
  return parsed;
};

const findProblemType = (node) => {
  const problem = deepFind(node, (n) =>
    Object.prototype.hasOwnProperty.call(n, "ProblemType")
  );
  return firstText(problem?.ProblemType, problem?.ProblemDetail, problem?.Problem);
};

const parseLoanedItems = (resultNode) => {
  const loanedRoot =
    resultNode?.LoanedItems ??
    resultNode?.loanedItems ??
    resultNode?.LoanedItem ??
    resultNode?.Items;
  const rows = asArray(loanedRoot?.LoanedItem ?? loanedRoot?.Item ?? loanedRoot);
  return rows
    .map((row) => {
      if (typeof row !== "object" || row === null) {
        return null;
      }
      const itemid = firstText(row.accession, row.Accession, row.itemCode, row.ItemCode, row.barcode);
      if (!itemid) {
        return null;
      }
      return {
        itemid,
        title: firstText(row.title, row.Title),
        duedate: formatDueDate(firstText(row.due_date, row.DueDate, row.duedate)) || "",
        fine: firstText(row.fine, row.Fine, row.amount_due) || "0"
      };
    })
    .filter(Boolean);
};

export const parseLookupUserResponse = (xml) => {
  const parsed = parser.parse(String(xml ?? ""));
  const result = findResultNode(parsed, "LookupUserResult", "LookupUserResponse");

  const message = firstText(result?.Message, result?.message, result?.StatusMessage);
  const isSuccess = toBool(result?.IsSuccess ?? result?.isSuccess);

  if (!isSuccess) {
    const failureMessage =
      message ||
      (String(xml).toLowerCase().includes("not a valid patron")
        ? "Not a Valid Patron"
        : "Invalid cardnumber");
    return {
      status: false,
      message: failureMessage,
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
    };
  }

  const loaneditems = parseLoanedItems(result);
  const patronid = firstText(result?.memberCode, result?.MemberCode, result?.patronid);
  const name = firstText(result?.membername, result?.MemberName, result?.name);

  return {
    status: true,
    message: "success",
    patronid,
    name,
    department: firstText(result?.department, result?.Department),
    email: firstText(result?.email, result?.Email),
    mobile: firstText(result?.mobile, result?.Mobile, result?.phone),
    photo: null,
    fine: firstText(result?.amount_due, result?.AmountDue, result?.fine) || "0",
    limit: firstText(result?.limit, result?.Limit) || "0",
    loaneditemscount: String(loaneditems.length),
    loaneditems,
    overdueitemscount: "0",
    overdueitems: []
  };
};

export const parseLookupItemResponse = (xml, fallbackItemId = "") => {
  const parsed = parser.parse(String(xml ?? ""));
  const result = findResultNode(parsed, "LookupitemResult", "LookupItemResult", "LookupitemResponse");

  const title = firstText(
    result?.title,
    result?.Title,
    result?.itemDetail?.title,
    result?.itemDetail?.Title,
    result?.ItemDetail?.title,
    result?.ItemDetail?.Title
  );
  const itemDetail = firstText(result?.itemDetail, result?.ItemDetail);
  const itemid = firstText(
    result?.itemCode,
    result?.ItemCode,
    result?.accession,
    result?.barcode,
    fallbackItemId
  );

  if (!title && !itemDetail) {
    const message = firstText(result?.Message, result?.message) || "Item not found";
    return {
      status: false,
      message,
      itemid: itemid || fallbackItemId,
      title: message
    };
  }

  return {
    status: true,
    message: "",
    itemid: itemid || fallbackItemId,
    title: title || itemDetail
  };
};

const parseCirculationResult = (xml, { fallbackItemId = "", fallbackPatronId = "" } = {}) => {
  const parsed = parser.parse(String(xml ?? ""));
  const problemType = findProblemType(parsed);
  if (problemType) {
    return {
      ok: false,
      itemId: fallbackItemId,
      patronId: fallbackPatronId,
      title: "",
      dueDate: "",
      screenMessage: problemType
    };
  }

  const result = findResultNode(
    parsed,
    "CheckOutItemResult",
    "CheckInItemResult",
    "RenewItemResult",
    "CheckOutItemResponse",
    "CheckInItemResponse",
    "RenewItemResponse"
  );

  const nestedProblem = findProblemType(result);
  if (nestedProblem) {
    return {
      ok: false,
      itemId: fallbackItemId,
      patronId: fallbackPatronId,
      title: "",
      dueDate: "",
      screenMessage: nestedProblem
    };
  }

  return {
    ok: true,
    itemId: firstText(result?.itemCode, result?.ItemCode, result?.accession, fallbackItemId),
    patronId: firstText(
      result?.memberCode,
      result?.MemberCode,
      result?.patronid,
      fallbackPatronId
    ),
    title: firstText(result?.title, result?.Title),
    dueDate: firstText(result?.due_date, result?.DueDate, result?.duedate),
    screenMessage: firstText(result?.Message, result?.message)
  };
};

export const parseCheckOutResponse = (xml, itemId, patronId) =>
  parseCirculationResult(xml, { fallbackItemId: itemId, fallbackPatronId: patronId });

export const parseCheckInResponse = (xml, itemId) =>
  parseCirculationResult(xml, { fallbackItemId: itemId });

export const parseRenewResponse = (xml, itemId, patronId) =>
  parseCirculationResult(xml, { fallbackItemId: itemId, fallbackPatronId: patronId });
