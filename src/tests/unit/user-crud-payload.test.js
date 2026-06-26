import { parseUserCrudPayload } from "../../modules/crud/utils/userCrudPayload.js";

describe("user CRUD payload parser", () => {
  it("maps uploaded image and multipart fields", () => {
    const req = {
      body: {
        username: "demo",
        email: "demo@example.com",
        mobileno: "9344002002",
        password: "secret",
        role_id: "2",
        status: "1",
        institute_id: "[1,2]"
      },
      file: {
        filename: "avatar.png"
      }
    };
    const res = {};
    let nextError;
    const next = (error) => {
      nextError = error;
    };

    parseUserCrudPayload(req, res, next);

    expect(nextError).toBeUndefined();
    expect(req.body.role_id).toBe(2);
    expect(req.body.institute_id).toEqual([1, 2]);
    expect(req.body.image).toBe("/api/v1/uploads/users/avatar.png");
  });

  it("parses multipart change tracker fields", () => {
    const req = {
      body: {
        updates: '{"username":"sam","password":"123456","status":1}',
        inserts: '{"institute_id":[2]}',
        deletes: '{"institute_id":[1]}'
      }
    };
    let nextError;
    const next = (error) => {
      nextError = error;
    };

    parseUserCrudPayload(req, {}, next);

    expect(nextError).toBeUndefined();
    expect(req.body.updates).toEqual({
      username: "sam",
      password: "123456",
      status: 1
    });
    expect(req.body.inserts).toEqual({ institute_id: [2] });
    expect(req.body.deletes).toEqual({ institute_id: [1] });
  });
});
