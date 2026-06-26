import request from "supertest";
import app from "../../app.js";

describe("System terminal endpoint", () => {
  it("does not require authorization header", async () => {
    const res = await request(app).get("/api/v1/system/terminal");
    expect(res.status).not.toBe(401);
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/institute_id/i);
  });

  it("still requires token on the protected crud terminal route", async () => {
    const res = await request(app).get("/api/v1/crud/terminal?institute_id=1");
    expect(res.status).toBe(401);
  });

  it("returns error for non-existent institute_id", async () => {
    const res = await request(app).get("/api/v1/system/terminal?institute_id=211111");
    expect(res.status).toBe(400);
    expect(res.body.status).toBe(false);
    expect(res.body.message).toMatch(/invalid institute_id/i);
  });
});
