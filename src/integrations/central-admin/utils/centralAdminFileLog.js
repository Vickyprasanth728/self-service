import { fileLog } from "../../../common/logging/selfserviceFileLog.js";

const summarizeRecord = (record) =>
  `${record.functionality} itemid=${record.itemid} patronid=${record.patronid || "-"} branch=${record.branch} university=${record.university}`;

export const writeCentralAdminFileLogs = async ({
  syncStatus,
  records,
  syncError = null,
  requestPayload = null
}) => {
  if (!fileLog.isEnabled()) {
    return;
  }

  await fileLog.writeCentralAdmin(
    `SYNC ${syncStatus.toUpperCase()}: count=${records.length}${syncError ? ` error=${syncError}` : ""}`
  );

  for (const record of records) {
    await fileLog.writeCentralAdmin(`${summarizeRecord(record)} status=${record.status}`);
  }

  if (requestPayload) {
    await fileLog.writeCentralAdmin(`REQUEST: ${JSON.stringify(requestPayload)}`);
  }
};
