import crypto from "crypto";
import { readerSerial } from "../utils/hardwareCompare.js";

/**
 * hardware_key = SHA256(
 *   machineId + institutionId + terminalId + cardReaderSerial + bookReaderSerial
 * )
 * machineId for this hash is taken from request.hardwareDetails (same as software_key string).
 */
export const computeHardwareKey = ({
  machineId,
  institutionId,
  terminalId,
  cardReaderSerial,
  bookReaderSerial
}) => {
  const material = [
    String(machineId ?? ""),
    String(institutionId ?? ""),
    String(terminalId ?? ""),
    String(cardReaderSerial ?? ""),
    String(bookReaderSerial ?? "")
  ].join("");

  return crypto.createHash("sha256").update(material, "utf8").digest("hex");
};

export const extractReaderSerials = ({ hardware, cardReader, bookReader }) => {
  const card =
    readerSerial(cardReader) ||
    readerSerial(hardware?.card_reader) ||
    "";
  const book =
    readerSerial(bookReader) ||
    readerSerial(hardware?.book_reader) ||
    "";
  return { cardReaderSerial: card, bookReaderSerial: book };
};

export const resolveMachineId = ({ softwareKey, hardware }) => {
  if (typeof softwareKey === "string" && softwareKey.trim()) {
    return softwareKey.trim().slice(0, 150);
  }
  if (hardware?.system_details) {
    return String(hardware.system_details).slice(0, 150);
  }
  return "unknown";
};
