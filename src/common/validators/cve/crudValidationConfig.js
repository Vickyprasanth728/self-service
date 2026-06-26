export const flowConfigJsonSchema = {
  type: "object",
  required: ["flowId", "steps", "transitions"],
  properties: {
    flowId: { type: "string", minLength: 1 },
    steps: { type: "array" },
    transitions: { type: "object" }
  }
};

export const crudValidationConfig = {
  users: {
    mandatory: ["username", "password", "role_id", "status", "email", "mobileno"],
    datatypes: {
      username: "string",
      password: "string",
      email: "string",
      mobileno: "string",
      image: "string",
      role_id: "number",
      status: "boolean",
      institute_id: "array"
    },
    fieldRules: {
      email: { format: "email" },
      mobileno: { minLength: 10, maxLength: 10, pattern: "^\\d{10}$" },
      image: { maxLength: 2000 }
    },
    unique: ["username", "email", "mobileno"],
    foreignKeys: {
      role_id: { table: "role", message: "Invalid role-id" },
      institute_id: { table: "institute", isArray: true, message: "Invalid institute-id" }
    }
  },
  institute: {
    mandatory: ["name", "status"],
    datatypes: { name: "string", status: "boolean" },
    unique: ["name"]
  },
  role: {
    mandatory: ["name", "status"],
    datatypes: { name: "string", status: "boolean", permissions: "array" },
    unique: ["name"],
    foreignKeys: { permissions: { table: "fpermissions", isArray: true, message: "Invalid permission-id" } }
  },
  sidebar: {
    mandatory: ["name"],
    datatypes: {
      name: "string",
      icon: "string",
      navigationtype: "string",
      route: "string",
      flow: "string",
      value: "string",
      parent_id: "number",
      fpermissions_id: "number"
    },
    enums: { navigationtype: ["group", "route", "flow"] },
    compositeUnique: [["name", "parent_id"]],
    foreignKeys: {
      fpermissions_id: { table: "fpermissions", message: "Invalid permission-id" },
      parent_id: { table: "sidebar", message: "Invalid parent sidebar-id" }
    },
    circularHierarchy: { parentField: "parent_id" }
  },
  fpermissions: {
    mandatory: ["name"],
    datatypes: { name: "string", parent_id: "number", bpermissions_id: "array" },
    compositeUnique: [["name", "parent_id"]],
    foreignKeys: {
      parent_id: { table: "fpermissions", message: "Invalid parent permission-id" },
      bpermissions_id: { table: "bpermissions", isArray: true, message: "Invalid backend permission-id" }
    },
    circularHierarchy: { parentField: "parent_id" }
  },
  bpermissions: {
    mandatory: ["name"],
    datatypes: { name: "string" },
    unique: ["name"]
  },
  businesssettings: {
    mandatory: ["name"],
    datatypes: {
      name: "string",
      options: "string",
      data_type: "string",
      parent_id: "number"
    },
    valueByDataType: true,
    valueByOptionsList: true,
    enums: { data_type: ["string", "number", "boolean", "json", "options"] },
    compositeUnique: [["name", "parent_id"]],
    foreignKeys: {
      parent_id: { table: "businesssettings", message: "Invalid parent_id" }
    },
    circularHierarchy: { parentField: "parent_id" }
  },
  businessinstitute: {
    mandatory: ["business_id", "institute_id"],
    datatypes: {
      business_id: "number",
      businesssettings_id: "number",
      institute_id: "number",
      terminal_id: "number",
      value: "string"
    },
    valueByBusinessSetting: true,
    foreignKeys: {
      business_id: { table: "businesssettings", message: "Invalid businesssettings_id" },
      institute_id: { table: "institute", message: "Invalid institute_id" },
      terminal_id: { table: "terminal", message: "Invalid terminal_id" }
    },
    compositeUnique: [["business_id", "institute_id", "terminal_id"]]
  },
  institutesidebarsettings: {
    mandatory: ["institute_id", "sidebar_id", "name", "navigationtype"],
    datatypes: {
      institute_id: "number",
      sidebar_id: "number",
      terminal_id: "number",
      name: "string",
      value: "string",
      navigationtype: "string",
      flow: "string",
      route: "string"
    },
    enums: { navigationtype: ["flow", "route", "group"] },
    foreignKeys: {
      institute_id: { table: "institute", message: "Invalid institute_id" },
      sidebar_id: { table: "sidebar", message: "Invalid sidebar_id" },
      terminal_id: { table: "terminal", message: "Invalid terminal_id" }
    },
    compositeUnique: [["institute_id", "sidebar_id", "terminal_id"]]
  },
  errordetail: {
    mandatory: ["code", "name"],
    datatypes: { code: "string", name: "string" },
    unique: ["code"]
  },
  instituteerrormap: {
    mandatory: ["institute_id", "error_id", "value"],
    datatypes: {
      institute_id: "number",
      terminal_id: "number",
      error_id: "number",
      value: "string"
    },
    foreignKeys: {
      institute_id: { table: "institute", message: "Invalid institute_id" },
      error_id: { table: "errordetail", message: "Invalid error_id" },
      terminal_id: { table: "terminal", message: "Invalid terminal_id" }
    },
    compositeUnique: [["institute_id", "error_id", "terminal_id"]]
  },
  screenconfig: {
    mandatory: ["institute_id", "value"],
    datatypes: { institute_id: "number", terminal_id: "number", value: "string" },
    foreignKeys: {
      institute_id: { table: "institute", message: "Invalid institute_id" },
      terminal_id: { table: "terminal", message: "Invalid terminal_id" }
    },
    compositeUnique: [["institute_id", "terminal_id"]]
  },
  flowconfig: {
    mandatory: ["institute_id", "value"],
    datatypes: { institute_id: "number", terminal_id: "number", value: "string" },
    foreignKeys: {
      institute_id: { table: "institute", message: "Invalid institute_id" },
      terminal_id: { table: "terminal", message: "Invalid terminal_id" }
    },
    compositeUnique: [["institute_id", "terminal_id"]]
  },
  terminal: {
    mandatory: ["institute_id", "name"],
    datatypes: { institute_id: "number", name: "string" },
    foreignKeys: { institute_id: { table: "institute", message: "Invalid institute_id" } },
    compositeUnique: [["institute_id", "name"]]
  },
  transaction: {
    mandatory: ["institute_id", "type", "cardid", "bookid", "title", "status"],
    datatypes: {
      institute_id: "number",
      terminal_id: "number",
      type: "string",
      cardid: "string",
      bookid: "string",
      title: "string",
      fine: "number",
      status: "string"
    },
    enums: { status: ["issue", "return", "renew", "fail"] },
    foreignKeys: {
      institute_id: { table: "institute", message: "Invalid institute_id" },
      terminal_id: { table: "terminal", message: "Invalid terminal_id" }
    }
  }
};
