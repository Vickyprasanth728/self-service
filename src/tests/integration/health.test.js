import request from "supertest";
import app from "../../app.js";

describe("Health endpoint", () => {
  it("returns service health", async () => {
    const res = await request(app).get("/api/v1/isrunning");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe(true);
    expect(res.body.data.service).toBe("selfservice-backend");
  });
});
