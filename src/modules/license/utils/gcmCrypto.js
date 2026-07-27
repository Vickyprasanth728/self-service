import crypto from "crypto";

const BASE36_ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyz";

const getEncryptionKeyBuffer = (hexKey) => {
  const keyHex = String(hexKey || "").trim();
  if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) {
    throw new Error("LICENSE_ENCRYPTION_KEY must be 64 hex characters (32 bytes)");
  }
  return Buffer.from(keyHex, "hex");
};

const bufferToBase36 = (buffer) => {
  let value = BigInt(`0x${Buffer.from(buffer).toString("hex") || "0"}`);
  if (value === 0n) return "0";
  let out = "";
  while (value > 0n) {
    const rem = Number(value % 36n);
    out = BASE36_ALPHABET[rem] + out;
    value /= 36n;
  }
  return out;
};

const base36ToBuffer = (str) => {
  const input = String(str || "")
    .trim()
    .toLowerCase();
  if (!input || !/^[0-9a-z]+$/.test(input)) {
    throw new Error("Invalid base36 input");
  }
  let value = 0n;
  for (const ch of input) {
    const idx = BASE36_ALPHABET.indexOf(ch);
    if (idx < 0) throw new Error("Invalid base36 character");
    value = value * 36n + BigInt(idx);
  }
  let hex = value.toString(16);
  if (hex.length % 2) hex = `0${hex}`;
  return Buffer.from(hex, "hex");
};

/**
 * Encrypt plaintext (string or object) with AES-256-GCM.
 * Layout: IV(12) + AuthTag(16) + Ciphertext → base36
 */
export const encryptGcmBase36 = (plaintext, hexKey) => {
  const key = getEncryptionKeyBuffer(hexKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const data = typeof plaintext === "string" ? plaintext : JSON.stringify(plaintext);
  const encrypted = Buffer.concat([cipher.update(data, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return bufferToBase36(Buffer.concat([iv, tag, encrypted]));
};

const tryDecryptLayout = (key, buffer, ivLen, tagAtEnd) => {
  if (buffer.length < ivLen + 16 + 1) return null;
  const iv = buffer.subarray(0, ivLen);
  let tag;
  let ciphertext;
  if (tagAtEnd) {
    tag = buffer.subarray(buffer.length - 16);
    ciphertext = buffer.subarray(ivLen, buffer.length - 16);
  } else {
    tag = buffer.subarray(ivLen, ivLen + 16);
    ciphertext = buffer.subarray(ivLen + 16);
  }
  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
};

/**
 * Decrypt base36 GCM blob. Accepts layouts:
 * - IV(12)+Tag(16)+Cipher (primary)
 * - IV(12)+Cipher+Tag(16)
 * - IV(16)+Tag(16)+Cipher
 * - IV(16)+Cipher+Tag(16)
 */
export const decryptGcmBase36 = (base36Value, hexKey) => {
  const key = getEncryptionKeyBuffer(hexKey);
  const buffer = base36ToBuffer(base36Value);
  const attempts = [
    [12, false],
    [12, true],
    [16, false],
    [16, true]
  ];
  for (const [ivLen, tagAtEnd] of attempts) {
    const result = tryDecryptLayout(key, buffer, ivLen, tagAtEnd);
    if (result != null) return result;
  }
  throw new Error("Failed to decrypt GCM base36 payload");
};

export const decryptGcmBase36Json = (base36Value, hexKey) => {
  const text = decryptGcmBase36(base36Value, hexKey);
  return JSON.parse(text);
};

export { getEncryptionKeyBuffer, bufferToBase36, base36ToBuffer };
