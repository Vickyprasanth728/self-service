import fs from "node:fs/promises";
import path from "node:path";
import Handlebars from "handlebars";
import { XMLValidator } from "fast-xml-parser";
import { AppError } from "../../../common/errors/AppError.js";
import { ERROR_CODES } from "../../../common/errors/errorCodes.js";

const templateFilenameByOperation = {
  lookupUser: "lookupUser.xml",
  lookupItem: "lookupItem.xml",
  checkin: "checkInItem.xml",
  checkout: "checkOutItem.xml",
  renew: "renewItem.xml"
};

const templatesRoot = path.resolve(process.cwd(), "templates", "KOHA");

export const loadTemplate = async (operation) => {
  const filename = templateFilenameByOperation[operation];

  if (!filename) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `Unsupported NCIP template operation '${operation}'`
    });
  }

  const filePath = path.join(templatesRoot, filename);
  try {
    return await fs.readFile(filePath, "utf8");
  } catch {
    throw new AppError({
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: `NCIP template not found: ${filePath}`
    });
  }
};

export const compileTemplate = async (operation, data) => {
  const source = await loadTemplate(operation);
  let xml;
  try {
    const template = Handlebars.compile(source, { noEscape: true });
    xml = template(data);
  } catch (error) {
    throw new AppError({
      statusCode: 400,
      code: ERROR_CODES.VALIDATION_ERROR,
      message: `NCIP template compile failed: ${error.message || "unknown error"}`
    });
  }
  validateCompiledXml(xml);
  return xml;
};

export const validateCompiledXml = (xml) => {
  if (!xml || !String(xml).trim()) {
    throw new AppError({
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: "Generated NCIP XML is empty"
    });
  }

  if (xml.includes("{{")) {
    throw new AppError({
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: "Unresolved template variables found in NCIP XML"
    });
  }

  const validation = XMLValidator.validate(xml);
  if (validation !== true) {
    throw new AppError({
      statusCode: 500,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: `Invalid NCIP XML generated: ${validation.err?.msg || "XML validation failed"}`
    });
  }
};
