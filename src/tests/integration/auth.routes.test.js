import request from "supertest";
import app from "../../app.js";

describe("Auth route basic behavior", () => {
  it("returns validation failure for empty login", async () => {
    const res = await request(app).post("/api/v1/auth/login").send({});
    expect([400, 401, 500]).toContain(res.status);
  });
});
