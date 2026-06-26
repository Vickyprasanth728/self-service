import { sequelize } from "../config/database.js";
import { User } from "../models/index.js";
import { signAccessToken } from "../modules/auth/services/tokenService.js";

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
  const data = await response.json();
  if (!response.ok) {
    throw new Error(`${method} ${path} -> ${response.status}: ${data.message}`);
  }
  return data;
};

const run = async () => {
  await sequelize.authenticate();
  const user = await User.findOne({ where: { status: true }, order: [["id", "ASC"]] });
  if (!user) {
    throw new Error("No active user found in database");
  }

  const token = signAccessToken({
    userid: user.id,
    role_id: user.role_id,
    username: user.username
  });

  const list = await request("/reports", { token });
  console.log("GET /reports ->", list.data.items.map((r) => r.report_code).join(", "));

  const issue = list.data.items.find((r) => r.report_code === "issue");
  const toDate = new Date().toISOString().slice(0, 10);
  const from = new Date();
  from.setDate(from.getDate() - 30);

  const result = await request(`/reports/${issue.id}/execute`, {
    method: "POST",
    token,
    body: {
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
    }
  });

  console.log(
    `POST /reports/${issue.id}/execute -> ${result.data.rows.length} rows / ${result.data.pagination.totalRows} total`
  );
  console.log("HTTP smoke test passed.");
  await sequelize.close();
};

run().catch(async (error) => {
  console.error(error.message);
  await sequelize.close();
  process.exit(1);
});
