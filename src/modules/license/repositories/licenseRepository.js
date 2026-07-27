import { Op } from "sequelize";
import { License, LicenseAuditLog, LicenseRenew } from "../models/License.js";
import { Institute, Terminal } from "../../../models/index.js";
import { LICENSE_STATUS } from "../constants/licenseStatus.js";

export const findInstituteByName = async (name) =>
  Institute.findOne({
    where: { name: String(name || "").trim(), status: true }
  });

export const findTerminalByName = async (instituteId, name) =>
  Terminal.findOne({
    where: {
      institute_id: instituteId,
      name: String(name || "").trim(),
      status: true
    }
  });

export const findLicenseByHardwareKey = async (hardwareKey) =>
  License.findOne({
    where: { hardware_key: hardwareKey },
    include: [
      { model: Institute, as: "institute" },
      { model: Terminal, as: "terminal" }
    ]
  });

export const findLicenseByClientId = async (clientId) =>
  License.findOne({
    where: { license_id: clientId },
    include: [
      { model: Institute, as: "institute" },
      { model: Terminal, as: "terminal" }
    ]
  });

export const findLicenseByHardwareKeyOrClientId = async ({ hardwareKey, clientId }) => {
  if (hardwareKey) {
    const byHw = await findLicenseByHardwareKey(hardwareKey);
    if (byHw) return byHw;
  }
  if (clientId) {
    return findLicenseByClientId(clientId);
  }
  return null;
};

export const clientIdExistsForOtherHardware = async (clientId, hardwareKey) => {
  const existing = await License.findOne({
    where: {
      license_id: clientId,
      hardware_key: { [Op.ne]: hardwareKey }
    }
  });
  return Boolean(existing);
};

export const createLicense = async (payload) => License.create(payload);

export const updateLicense = async (license, updates) => {
  Object.assign(license, updates);
  await license.save();
  return license;
};

export const createAuditLog = async ({ licenseId, action, requestPayload, responseCode, ipAddress }) =>
  LicenseAuditLog.create({
    license_id: licenseId || null,
    action,
    request_payload:
      typeof requestPayload === "string"
        ? requestPayload
        : requestPayload
          ? JSON.stringify(requestPayload)
          : null,
    response_code: responseCode || null,
    ip_address: ipAddress || null
  });

export const createRenewHistory = async (payload) => LicenseRenew.create(payload);

export const toLicensePublic = (license) => {
  if (!license) return null;
  const json = typeof license.toJSON === "function" ? license.toJSON() : license;
  return {
    id: json.id,
    license_id: json.license_id,
    software_name: json.software_name,
    status: json.status,
    expiry_date: json.expiry_date,
    activation_server_key: json.activation_server_key,
    activation_key: json.activation_key,
    hardware_key: json.hardware_key,
    institute_id: json.institute_id,
    terminal_id: json.terminal_id,
    institute_name: json.institute?.name || null,
    terminal_name: json.terminal?.name || null,
    agent_version: json.agent_version,
    machine_id: json.machine_id,
    card_reader_serial: json.card_reader_serial,
    book_reader_serial: json.book_reader_serial,
    createdat: json.createdat,
    lastmodifiedat: json.lastmodifiedat
  };
};

export { LICENSE_STATUS, License, LicenseAuditLog, LicenseRenew };
