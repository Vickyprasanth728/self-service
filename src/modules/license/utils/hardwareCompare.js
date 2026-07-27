/**
 * Required hardware fields for verify (from hardwareCompare + ICS tests).
 */
export const REQUIRED_HARDWARE_FIELDS = [
  "institute_name",
  "terminal_name",
  "system_details",
  "card_reader",
  "book_reader"
];

const readerSerial = (reader) => {
  if (!reader || typeof reader !== "object") return "";
  return String(reader.readerSerial ?? reader.serial ?? "").trim();
};

const readerType = (reader) => {
  if (!reader || typeof reader !== "object") return "";
  return String(reader.readerType ?? reader.type ?? "").trim();
};

export const hasCompleteHardware = (hw) => {
  if (!hw || typeof hw !== "object") return false;
  if (!String(hw.institute_name || "").trim()) return false;
  if (!String(hw.terminal_name || "").trim()) return false;
  if (!String(hw.system_details || "").trim()) return false;
  if (!readerSerial(hw.card_reader) || !readerType(hw.card_reader)) return false;
  if (!readerSerial(hw.book_reader) || !readerType(hw.book_reader)) return false;
  return true;
};

/**
 * Compare two decrypted hardware payloads.
 * Returns mismatch code key or null if match.
 */
export const compareHardware = (requestHw, serverHw) => {
  if (!hasCompleteHardware(requestHw)) {
    return { codeKey: "INVALID_HARDWARE_DETAILS", mismatchField: undefined };
  }
  if (!hasCompleteHardware(serverHw)) {
    return { codeKey: "HARDWARE_MISMATCH", mismatchField: undefined };
  }

  if (String(requestHw.institute_name).trim() !== String(serverHw.institute_name).trim()) {
    return { codeKey: "INSTITUTION_MISMATCH", mismatchField: "institute_name" };
  }
  if (String(requestHw.terminal_name).trim() !== String(serverHw.terminal_name).trim()) {
    return { codeKey: "TERMINAL_MISMATCH", mismatchField: "terminal_name" };
  }
  if (String(requestHw.system_details).trim() !== String(serverHw.system_details).trim()) {
    return { codeKey: "MACHINE_MISMATCH", mismatchField: "system_details" };
  }

  if (
    readerType(requestHw.card_reader) !== readerType(serverHw.card_reader) ||
    readerSerial(requestHw.card_reader) !== readerSerial(serverHw.card_reader)
  ) {
    return { codeKey: "CARD_READER_MISMATCH", mismatchField: "card_reader" };
  }

  if (
    readerType(requestHw.book_reader) !== readerType(serverHw.book_reader) ||
    readerSerial(requestHw.book_reader) !== readerSerial(serverHw.book_reader)
  ) {
    return { codeKey: "BOOK_READER_MISMATCH", mismatchField: "book_reader" };
  }

  return null;
};

export { readerSerial, readerType };
