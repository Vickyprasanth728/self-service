import request from "supertest";
import app from "../../app.js";

describe("Settings default endpoint", () => {
  it("requires institute_id and terminal_id", async () => {
    const res = await request(app).get("/api/v1/settings/default");
    expect(res.status).toBe(400);
    expect(res.body.status).toBe(false);
    expect(res.body.message).toMatch(/institute_id/i);
  });

  it("requires terminal_id when institute_id is provided", async () => {
    const res = await request(app).get("/api/v1/settings/default?institute_id=1");
    expect(res.status).toBe(400);
    expect(res.body.status).toBe(false);
    expect(res.body.message).toMatch(/terminal_id/i);
  });

  it("does not require authorization header", async () => {
    const res = await request(app).get("/api/v1/settings/default?institute_id=1&terminal_id=1");
    expect(res.status).not.toBe(401);
  });

  it("returns kiosk_password with university, branch, and system when configured", async () => {
    const res = await request(app).get("/api/v1/settings/default?institute_id=1&terminal_id=1");
    if (res.status !== 200) {
      return;
    }

    expect(res.body.status).toBe(true);
    expect(res.body.data).toMatchObject({
      kiosk_password: expect.anything(),
      university: expect.any(String),
      branch: expect.any(String),
      system: expect.any(String),
      card_reader_type: expect.anything()
    });
  });
});
