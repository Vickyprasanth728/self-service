import request from "supertest";
import app from "../../app.js";

describe("Home routes", () => {
  it("returns unauthorized when topusers request has no bearer token", async () => {
    const res = await request(app).post("/api/v1/home/topusers").send({});
    expect(res.status).toBe(401);
    expect(res.body.status).toBe(false);
    expect(res.body.message).toMatch(/authorization|token/i);
  });

  it("returns unauthorized when newarrivals request has no bearer token", async () => {
    const res = await request(app).post("/api/v1/home/newarrivals").send({});
    expect(res.status).toBe(401);
    expect(res.body.status).toBe(false);
    expect(res.body.message).toMatch(/authorization|token/i);
  });
});
