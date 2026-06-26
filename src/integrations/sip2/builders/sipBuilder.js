import { sipTimestamp } from "../utils/date.js";

const field = (tag, value) => `${tag}${value ?? ""}|`;

export const buildLoginMessage = ({ username, password, location = "" }) =>
  `9300CN${username}|CO${password}|CP${location}|`;

export const buildStatusMessage = ({ statusCode = "0", maxPrintWidth = "999", protocolVersion = "2.00" }) =>
  `99${statusCode}${maxPrintWidth}${protocolVersion}`;

const PATRON_INFO_SUMMARY_LENGTH = 10;

export const buildPatronInfoSummary = ({
  holdItems = false,
  overdueItems = false,
  chargedItems = true,
  fineItems = false,
  recallItems = false,
  unavailableHolds = false,
  feeItems = false
} = {}) => {
  const flags = [
    holdItems,
    overdueItems,
    chargedItems,
    fineItems,
    recallItems,
    unavailableHolds,
    feeItems
  ];
  const summary = flags.map((enabled) => (enabled ? "Y" : " ")).join("");
  return summary.padEnd(PATRON_INFO_SUMMARY_LENGTH, " ");
};

export const buildPatronInfoMessage = ({
  institutionId,
  patronId,
  terminalPassword = "",
  language = "000",
  summary = buildPatronInfoSummary(),
  startItem,
  endItem
}) => {
  let message = `63${language}${sipTimestamp()}${summary}AO${institutionId}|AA${patronId}|AC${terminalPassword}|`;
  if (startItem !== undefined && startItem !== null && String(startItem).trim() !== "") {
    message += `BP${startItem}|`;
  }
  if (endItem !== undefined && endItem !== null && String(endItem).trim() !== "") {
    message += `BQ${endItem}|`;
  }
  return message;
};

export const buildItemInfoMessage = ({ institutionId, itemId, terminalPassword = "" }) =>
  `17${sipTimestamp()}AO${institutionId}|AB${itemId}|AC${terminalPassword}|`;

export const buildCheckoutMessage = ({ institutionId, patronId, itemId, terminalPassword = "" }) =>
  `11YN${sipTimestamp()}${sipTimestamp()}AO${institutionId}|AA${patronId}|AB${itemId}|AC${terminalPassword}|`;

export const buildCheckinMessage = ({ institutionId, itemId, terminalPassword = "", currentLocation = "" }) =>
  `09N${sipTimestamp()}${sipTimestamp()}AP${currentLocation}|AO${institutionId}|AB${itemId}|AC${terminalPassword}|`;

export const buildRenewMessage = ({ institutionId, patronId, itemId, terminalPassword = "" }) =>
  `29YN${sipTimestamp()}${sipTimestamp()}AO${institutionId}|AA${patronId}|AB${itemId}|AC${terminalPassword}|`;

export const parseVariableFields = (raw) => {
  const pairs = {};
  const parts = raw.split("|");
  parts.forEach((part) => {
    if (part.length >= 2) {
      const key = part.slice(0, 2);
      const value = part.slice(2);
      if (!pairs[key]) {
        pairs[key] = [];
      }
      pairs[key].push(value);
    }
  });
  return pairs;
};

export const getSingle = (fields, key, fallback = "") => fields[key]?.[0] ?? fallback;

export const getMany = (fields, key) => fields[key] ?? [];

export const buildResendRequest = () => "97";

export const buildField = field;
