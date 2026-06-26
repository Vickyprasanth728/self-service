import { CrudService } from "../../modules/crud/services/crudService.js";
import { normalizeCrudTableName } from "../../modules/crud/config/tableRegistry.js";

describe("CrudService", () => {
  it("throws for unsupported table", () => {
    const service = new CrudService();
    expect(() => service.getConfigOrThrow("unknown_table")).toThrow();
  });

  it("resolves user route alias to users registry key", () => {
    expect(normalizeCrudTableName("user")).toBe("users");
    const service = new CrudService();
    const { normalizedTableName } = service.getConfigOrThrow("user");
    expect(normalizedTableName).toBe("users");
  });
});
