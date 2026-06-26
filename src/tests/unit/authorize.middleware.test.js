import { roleHasFeatureAccess } from "../../common/middleware/authorize.js";

describe("roleHasFeatureAccess", () => {
  const roleModule = { id: 10, name: "Role" };
  const viewRoleAction = { id: 101, name: "Viewrole", parent_id: 10 };
  const reportsModule = { id: 20, name: "Reports" };

  it("denies child action when only the parent module is assigned", () => {
    const assigned = new Set([roleModule.id]);
    expect(roleHasFeatureAccess(assigned, roleModule, viewRoleAction)).toBe(false);
  });

  it("allows child action when the specific action feature is assigned", () => {
    const assigned = new Set([viewRoleAction.id]);
    expect(roleHasFeatureAccess(assigned, roleModule, viewRoleAction)).toBe(true);
  });

  it("allows module-level permission when action resolves to the module itself", () => {
    const assigned = new Set([reportsModule.id]);
    expect(roleHasFeatureAccess(assigned, reportsModule, reportsModule)).toBe(true);
  });

  it("denies module-level permission when the module is not assigned", () => {
    const assigned = new Set([viewRoleAction.id]);
    expect(roleHasFeatureAccess(assigned, reportsModule, reportsModule)).toBe(false);
  });
});
