const CHECKSUM_SUFFIX = /AY([0-9A-Fa-f]{4})$/;

export const calculateChecksum = (messageWithSequence) => {
  let sum = 0;
  for (let i = 0; i < messageWithSequence.length; i += 1) {
    sum += messageWithSequence.charCodeAt(i);
  }
  const checksum = ((~sum + 1) & 0xffff).toString(16).toUpperCase().padStart(4, "0");
  return checksum;
};

export const appendChecksum = (messageWithSequence) =>
  `${messageWithSequence}AY${calculateChecksum(messageWithSequence)}`;

export const stripLineBreaks = (rawMessage) => String(rawMessage ?? "").replace(/\r|\n/g, "");

export const hasResponseChecksum = (rawMessage) =>
  CHECKSUM_SUFFIX.test(stripLineBreaks(rawMessage));

export const stripChecksum = (rawMessage) => stripLineBreaks(rawMessage).replace(CHECKSUM_SUFFIX, "");

export const verifyChecksum = (rawMessage) => {
  const trimmed = stripLineBreaks(rawMessage);
  const match = trimmed.match(CHECKSUM_SUFFIX);
  if (!match) {
    return false;
  }
  const payload = trimmed.slice(0, -6);
  const expected = match[1].toUpperCase();
  const calculated = calculateChecksum(payload);
  return expected === calculated;
};
