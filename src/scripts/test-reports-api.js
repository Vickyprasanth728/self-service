const baseUrl = process.env.API_BASE_URL || "http://localhost:5014/api/v1";

const request = async (path, { method = "GET", token, body } = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });

  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }

  if (!response.ok) {
    const message = typeof data === "object" ? data.message || JSON.stringify(data) : data;
    throw new Error(`${method} ${path} failed (${response.status}): ${message}`);
  }

  return data;
};

const run = async () => {
  console.log("1. Login...");
  const username = process.env.TEST_USERNAME || "superadmin";
  const password = process.env.TEST_PASSWORD || "1234";

  const login = await request("/auth/login", {
    method: "POST",
    body: { username, password }
  });
  const token = login.accessToken;
  console.log("   OK - token received");

  console.log("2. List reports...");
  const list = await request("/reports", { token });
  console.log(`   OK - ${list.data.items.length} reports`);

  const issueReport = list.data.items.find((item) => item.report_code === "issue");
  if (!issueReport) {
    throw new Error("Issue report not found (expected id 1 in transaction report registry)");
  }

  console.log("3. Get issue report details...");
  const details = await request(`/reports/${issueReport.id}`, { token });
  console.log(`   OK - ${details.data.filters.length} filters`);

  console.log("4. Execute issue report...");
  const today = new Date();
  const toDate = today.toISOString().slice(0, 10);
  const from = new Date(today);
  from.setDate(from.getDate() - 30);
  const fromDate = from.toISOString().slice(0, 10);

  const result = await request(`/reports/${issueReport.id}/execute`, {
    method: "POST",
    token,
    body: {
      filters: {
        instituteId: 1,
        fromDate,
        toDate,
        terminalId: "",
        cardid: "",
        bookid: "",
        username: ""
      },
      pagination: { page: 1, pageSize: 10 }
    }
  });
  console.log(`   OK - ${result.data.rows.length} rows, total ${result.data.pagination.totalRows}`);

  const overdueReport = list.data.items.find((item) => item.report_code === "overdue");
  console.log("5. Execute overdue report...");
  const overdue = await request(`/reports/${overdueReport.id}/execute`, {
    method: "POST",
    token,
    body: {
      filters: {
        instituteId: 1,
        asOfDate: toDate,
        terminalId: "",
        cardid: "",
        bookid: ""
      },
      pagination: { page: 1, pageSize: 10 }
    }
  });
  console.log(`   OK - ${overdue.data.rows.length} overdue rows`);

  console.log("\nAll report API checks passed.");
};

run().catch((error) => {
  console.error("\nReport API test failed:");
  console.error(error.message);
  process.exit(1);
});
