import { sequelize } from "../config/database.js";
import "../models/index.js";
import { reportService } from "../modules/reports/services/reportService.js";
import { TRANSACTION_REPORTS } from "../modules/reports/constants/transactionReportRegistry.js";

const auth = { userid: 1, role_id: 1, username: "superadmin" };

const run = async () => {
  await sequelize.authenticate();
  console.log("DB connected");

  const list = await reportService.listSidebarReports();
  console.log(`Reports: ${list.items.map((r) => r.report_code).join(", ")}`);

  const issue = list.items.find((r) => r.report_code === "issue");
  if (!issue) {
    throw new Error("Issue report definition missing from transaction report registry");
  }

  const today = new Date();
  const toDate = today.toISOString().slice(0, 10);
  const from = new Date(today);
  from.setDate(from.getDate() - 30);

  const result = await reportService.executeReport(
    issue.id,
    {
      filters: {
        instituteId: 1,
        fromDate: from.toISOString().slice(0, 10),
        toDate,
        terminalId: "",
        cardid: "",
        bookid: "",
        username: ""
      },
      pagination: { page: 1, pageSize: 5 }
    },
    auth
  );

  console.log(`Issue rows: ${result.rows.length}, total: ${result.pagination.totalRows}`);

  const overdue = list.items.find((r) => r.report_code === "overdue");
  const overdueResult = await reportService.executeReport(
    overdue.id,
    {
      filters: { instituteId: 1, asOfDate: toDate, terminalId: "", cardid: "", bookid: "" },
      pagination: { page: 1, pageSize: 5 }
    },
    auth
  );
  console.log(`Overdue rows: ${overdueResult.rows.length}, total: ${overdueResult.pagination.totalRows}`);

  console.log(`In-code report definitions: ${TRANSACTION_REPORTS.length}`);
  console.log("Service test passed.");
  await sequelize.close();
};

run().catch(async (error) => {
  console.error("Service test failed:", error.message);
  if (error.parent?.sql) {
    console.error("SQL:", error.parent.sql);
  }
  await sequelize.close();
  process.exit(1);
});
