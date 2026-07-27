const toArray = (value) => (Array.isArray(value) ? value : [value]);

const pad2 = (value) => String(value).padStart(2, "0");

export const SOFTWARE_NAME = "Self Service";

export const formatCentralAdminDateTime = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
};

const normalizeResultRows = (result) => result?.data || result?.results || [];

const resolvePatronId = ({ functionality, patronId, resultRow, result }) => {
  if (functionality === "Return") {
    const fromRow = resultRow?.patronid ?? resultRow?.patronId;
    if (fromRow !== undefined && fromRow !== null && String(fromRow).trim() !== "") {
      return String(fromRow).trim();
    }
    const fromResult = result?.patronid ?? result?.patronId;
    if (fromResult !== undefined && fromResult !== null && String(fromResult).trim() !== "") {
      return String(fromResult).trim();
    }
  }
  return String(patronId || "");
};

const mapRowToCentralAdminRecord = ({
  itemId,
  functionality,
  patronId,
  resultRow,
  result,
  branch,
  system,
  university,
  datetime,
  userIn = ""
}) => {
  const isSuccess = resultRow?.status === "SUCCESS";
  const duedateRaw = resultRow?.duedate;
  const duedate =
    duedateRaw !== undefined && duedateRaw !== null && String(duedateRaw).trim() !== ""
      ? String(duedateRaw).trim()
      : " ";

  return {
    itemid: String(itemId),
    functionality,
    patronid: resolvePatronId({ functionality, patronId, resultRow, result }),
    title: String(resultRow?.title || ""),
    duedate,
    status: isSuccess ? "True" : "False",
    remarks: isSuccess ? "" : String(resultRow?.remarks || resultRow?.message || ""),
    system: String(system),
    datetime,
    branch: String(branch),
    university: String(university),
    softwarename: SOFTWARE_NAME,
    userin: String(userIn || "")
  };
};

export const buildCentralAdminTransactionPayload = ({
  functionality,
  patronId,
  itemIds,
  result,
  branch,
  system,
  university,
  datetime = new Date(),
  userIn = ""
}) => {
  const resultRows = normalizeResultRows(result);
  const formattedDateTime = formatCentralAdminDateTime(datetime);

  const data = toArray(itemIds).map((itemId) => {
    const resultRow = resultRows.find((row) => String(row.itemid) === String(itemId));
    return mapRowToCentralAdminRecord({
      itemId,
      functionality,
      patronId,
      resultRow,
      result,
      branch,
      system,
      university,
      datetime: formattedDateTime,
      userIn
    });
  });

  return { data };
};
