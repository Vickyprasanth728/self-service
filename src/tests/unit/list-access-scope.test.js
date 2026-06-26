import {
  isAdminRoleName,
  isSuperAdminRole,
  resolveListAccessMode
} from "../../modules/crud/utils/listAccessScope.js";
import { ROLE_NAMES } from "../../common/constants/roles.js";

describe("listAccessScope helpers", () => {
  it("detects superadmin role by flag or name", () => {
    expect(isSuperAdminRole({ issuperadmin: true, name: "Custom" })).toBe(true);
    expect(isSuperAdminRole({ issuperadmin: false, name: ROLE_NAMES.SUPERADMIN })).toBe(true);
    expect(isSuperAdminRole({ issuperadmin: false, name: "Admin" })).toBe(false);
  });

  it("detects admin role name case-insensitively", () => {
    expect(isAdminRoleName({ name: "Admin" })).toBe(true);
    expect(isAdminRoleName({ name: "admin" })).toBe(true);
    expect(isAdminRoleName({ name: "Librarian" })).toBe(false);
  });

  it("resolves list access mode for users and roles", () => {
    expect(resolveListAccessMode({ issuperadmin: true, name: "Superadmin" })).toBe("all");
    expect(resolveListAccessMode({ issuperadmin: false, name: "Admin" })).toBe("admin");
    expect(resolveListAccessMode({ issuperadmin: false, name: "Librarian" })).toBe("self");
    expect(resolveListAccessMode({ issuperadmin: false, name: "Institute Admin" })).toBe("self");
  });
});
