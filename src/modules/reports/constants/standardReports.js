const TRANSACTION_STATUS_OPTIONS = {
  issue: [
    { value: "issue", label: "Issue" },
    { value: "fail", label: "Fail" }
  ],
  return: [
    { value: "return", label: "Return" },
    { value: "fail", label: "Fail" }
  ],
  renew: [
    { value: "renew", label: "Renew" },
    { value: "fail", label: "Fail" }
  ],
  overdue: [{ value: "issue", label: "Issue" }]
};

const buildStatusFilter = (reportCode, displayOrder) => ({
  label_name: "Status",
  placeholder_name: "status",
  filter_type: "dropdown",
  is_required: false,
  display_order: displayOrder,
  default_value: reportCode === "overdue" ? "issue" : reportCode,
  dropdown_static_json: TRANSACTION_STATUS_OPTIONS[reportCode] ?? TRANSACTION_STATUS_OPTIONS.issue
});

const appendStatusFilter = (filters, reportCode) => {
  const withoutStatus = filters.filter((filter) => filter.placeholder_name !== "status");
  const displayOrder = Math.max(0, ...withoutStatus.map((filter) => filter.display_order)) + 1;
  return [...withoutStatus, buildStatusFilter(reportCode, displayOrder)];
};

const COMMON_TRANSACTION_FILTERS = [
  {
    label_name: "Institute",
    placeholder_name: "instituteId",
    filter_type: "dropdown",
    is_required: true,
    display_order: 1,
    dropdown_query:
      "SELECT id AS value, name AS label FROM institute WHERE status = 1 ORDER BY name"
  },
  {
    label_name: "From Date",
    placeholder_name: "fromDate",
    filter_type: "date",
    is_required: true,
    display_order: 2
  },
  {
    label_name: "To Date",
    placeholder_name: "toDate",
    filter_type: "date",
    is_required: true,
    display_order: 3
  },
  {
    label_name: "Terminal",
    placeholder_name: "terminalId",
    filter_type: "dropdown",
    is_required: false,
    display_order: 4,
    dropdown_query:
      "SELECT id AS value, name AS label FROM terminal WHERE institute_id = #instituteId# AND status = 1 ORDER BY name"
  },
  {
    label_name: "Patron ID",
    placeholder_name: "cardid",
    filter_type: "text",
    is_required: false,
    display_order: 5
  },
  {
    label_name: "Item ID",
    placeholder_name: "bookid",
    filter_type: "text",
    is_required: false,
    display_order: 6
  },
  {
    label_name: "Operator Username",
    placeholder_name: "username",
    filter_type: "text",
    is_required: false,
    display_order: 7
  }
];

const OPTIONAL_CLAUSES = `
  AND (#terminalId# IS NULL OR #terminalId# = '' OR t.terminal_id = #terminalId#)
  AND (#cardid# IS NULL OR #cardid# = '' OR t.cardid LIKE CONCAT('%', #cardid#, '%'))
  AND (#bookid# IS NULL OR #bookid# = '' OR t.bookid LIKE CONCAT('%', #bookid#, '%'))
  AND (#username# IS NULL OR #username# = '' OR u.username = #username#)`;

const TRANSACTION_SELECT = `SELECT
  t.id,
  t.institute_id,
  i.name AS institute_name,
  t.terminal_id,
  term.name AS terminal_name,
  t.bookid AS itemid,
  t.cardid AS patronid,
  t.title,
  t.duedate,
  t.status,
  t.type,
  t.fine,
  t.remarks,
  t.createdat AS transtime,
  u.username AS operator_username
FROM transaction t
INNER JOIN institute i ON i.id = t.institute_id
LEFT JOIN terminal term ON term.id = t.terminal_id
LEFT JOIN users u ON u.id = t.createdby
WHERE t.institute_id = #instituteId#
  AND t.status = #status#
  AND t.type = '#type#'
  AND t.createdat BETWEEN #fromDate# AND #toDate#
  ${OPTIONAL_CLAUSES}
ORDER BY t.createdat DESC`;

export const STANDARD_REPORTS = [
  {
    report_code: "issue",
    report_name: "Issue Report",
    sidebar_name: "Issue Report",
    description: "All successful issue transactions for the selected institute and date range.",
    sort_order: 1,
    query_text: TRANSACTION_SELECT.replace(/#type#/g, "issue")
  },
  {
    report_code: "return",
    report_name: "Return Report",
    sidebar_name: "Return Report",
    description: "All successful return transactions for the selected institute and date range.",
    sort_order: 2,
    query_text: TRANSACTION_SELECT.replace(/#type#/g, "return")
  },
  {
    report_code: "renew",
    report_name: "Renew Report",
    sidebar_name: "Renew Report",
    description: "All successful renew transactions for the selected institute and date range.",
    sort_order: 3,
    query_text: TRANSACTION_SELECT.replace(/#type#/g, "renew")
  },
  {
    report_code: "overdue",
    report_name: "Overdue Report",
    sidebar_name: "Overdue Report",
    description: "Issued items not returned as of the selected date.",
    sort_order: 4,
    query_text: `SELECT
  issue_tx.id,
  issue_tx.institute_id,
  i.name AS institute_name,
  issue_tx.terminal_id,
  term.name AS terminal_name,
  issue_tx.bookid AS itemid,
  issue_tx.cardid AS patronid,
  issue_tx.title,
  issue_tx.duedate,
  DATEDIFF(#asOfDate#, issue_tx.duedate) AS overdue_days,
  issue_tx.createdat AS issued_at,
  u.username AS operator_username
FROM transaction issue_tx
INNER JOIN institute i ON i.id = issue_tx.institute_id
LEFT JOIN terminal term ON term.id = issue_tx.terminal_id
LEFT JOIN users u ON u.id = issue_tx.createdby
WHERE issue_tx.institute_id = #instituteId#
  AND issue_tx.status = #status#
  AND issue_tx.type = 'issue'
  AND issue_tx.duedate IS NOT NULL
  AND issue_tx.duedate < #asOfDate#
  AND (#terminalId# IS NULL OR #terminalId# = '' OR issue_tx.terminal_id = #terminalId#)
  AND (#cardid# IS NULL OR #cardid# = '' OR issue_tx.cardid LIKE CONCAT('%', #cardid#, '%'))
  AND (#bookid# IS NULL OR #bookid# = '' OR issue_tx.bookid LIKE CONCAT('%', #bookid#, '%'))
  AND NOT EXISTS (
    SELECT 1
    FROM transaction return_tx
    WHERE return_tx.institute_id = issue_tx.institute_id
      AND return_tx.bookid = issue_tx.bookid
      AND return_tx.cardid = issue_tx.cardid
      AND return_tx.status = 'return'
      AND return_tx.type = 'return'
      AND return_tx.createdat > issue_tx.createdat
      AND return_tx.createdat <= #asOfDate#
  )
ORDER BY issue_tx.duedate ASC`,
    filters: [
      {
        label_name: "Institute",
        placeholder_name: "instituteId",
        filter_type: "dropdown",
        is_required: true,
        display_order: 1,
        dropdown_query:
          "SELECT id AS value, name AS label FROM institute WHERE status = 1 ORDER BY name"
      },
      {
        label_name: "As Of Date",
        placeholder_name: "asOfDate",
        filter_type: "date",
        is_required: true,
        display_order: 2
      },
      {
        label_name: "Terminal",
        placeholder_name: "terminalId",
        filter_type: "dropdown",
        is_required: false,
        display_order: 3,
        dropdown_query:
          "SELECT id AS value, name AS label FROM terminal WHERE institute_id = #instituteId# AND status = 1 ORDER BY name"
      },
      {
        label_name: "Patron ID",
        placeholder_name: "cardid",
        filter_type: "text",
        is_required: false,
        display_order: 4
      },
      {
        label_name: "Item ID",
        placeholder_name: "bookid",
        filter_type: "text",
        is_required: false,
        display_order: 5
      }
    ]
  }
].map((report) => ({
  ...report,
  filters: appendStatusFilter(report.filters ?? COMMON_TRANSACTION_FILTERS, report.report_code)
}));
