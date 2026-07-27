import { LmsSessionPool } from "../../modules/lms/services/lmsSessionPool.js";

describe("LmsSessionPool", () => {
  test("builds stable SIP and AUTOLIB session keys", () => {
    const pool = new LmsSessionPool(60_000);
    const sipKey = pool.buildSessionKey(
      {
        institute_id: 1,
        terminal_id: 4,
        host: "157.173.222.158",
        port: 6001
      },
      "SIP"
    );
    const autoLibKey = pool.buildSessionKey(
      {
        institute_id: 1,
        terminal_id: 4,
        host: "157.173.222.158",
        port: 6001
      },
      "AUTOLIB"
    );

    expect(sipKey).toBe("SIP:1:4:157.173.222.158:6001");
    expect(autoLibKey).toBe("AUTOLIB:1:4:157.173.222.158:6001");
  });

  test("builds EGRANTALAYA session key from host URL", () => {
    const pool = new LmsSessionPool(60_000);
    const key = pool.buildSessionKey(
      {
        institute_id: 2,
        terminal_id: 3,
        host: "http://lms.example.com/service.asmx"
      },
      "EGRANTALAYA"
    );
    expect(key).toBe("EGRANTALAYA:2:3:http://lms.example.com/service.asmx");
  });

  test("reuses handler within idle window", async () => {
    const pool = new LmsSessionPool(60_000);
    const calls = [];

    const factory = () => ({
      initialize: async () => calls.push("init"),
      login: async () => calls.push("login"),
      close: async () => calls.push("close"),
      checkout: async () => "ok"
    });

    await pool.run("SIP", { institute_id: 1, terminal_id: 1, host: "h", port: 1 }, factory, (handler) =>
      handler.checkout({})
    );
    await pool.run("SIP", { institute_id: 1, terminal_id: 1, host: "h", port: 1 }, factory, (handler) =>
      handler.checkout({})
    );

    expect(calls).toEqual(["init", "login"]);
  });

  test("invalidates session after handler error", async () => {
    const pool = new LmsSessionPool(60_000);
    const calls = [];
    let attempt = 0;

    const factory = () => ({
      initialize: async () => calls.push("init"),
      login: async () => calls.push("login"),
      close: async () => calls.push("close"),
      checkout: async () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error("sip failed");
        }
        calls.push("checkout");
        return "ok";
      }
    });

    const config = { institute_id: 2, terminal_id: 1, host: "h", port: 2 };

    await expect(
      pool.run("SIP", config, factory, (handler) => handler.checkout({}))
    ).rejects.toThrow("sip failed");

    await pool.run("SIP", config, factory, (handler) => handler.checkout({}));

    expect(calls).toEqual(["init", "login", "close", "init", "login", "checkout"]);
  });
});
