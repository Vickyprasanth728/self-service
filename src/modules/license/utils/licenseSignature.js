import crypto from "crypto";

/**
 * Build signing body: payload without software_key / softwareKey
 */
export const buildSigningBody = (payload) => {
  if (!payload || typeof payload !== "object") return {};
  const body = { ...payload };
  delete body.software_key;
  delete body.softwareKey;
  return body;
};

export const canonicalSigningJson = (payload) => JSON.stringify(buildSigningBody(payload));

/**
 * HMAC-SHA256 of canonical JSON, base64 signature.
 * Primary key: LICENSE_MGMT_SECRET_KEY (utf8)
 * Legacy fallback: LICENSE_ENCRYPTION_KEY (hex buffer)
 */
export const computeHmacSignature = (payload, mgmtSecretKey, encryptionKeyHex) => {
  const body = canonicalSigningJson(payload);
  const primary = crypto
    .createHmac("sha256", Buffer.from(String(mgmtSecretKey || ""), "utf8"))
    .update(body, "utf8")
    .digest("base64");

  if (!encryptionKeyHex) {
    return { primary, legacy: null };
  }

  try {
    const legacyKey = Buffer.from(String(encryptionKeyHex), "hex");
    const legacy = crypto.createHmac("sha256", legacyKey).update(body, "utf8").digest("base64");
    return { primary, legacy };
  } catch {
    return { primary, legacy: null };
  }
};

export const verifyHmacSignature = (signatureObj, mgmtSecretKey, encryptionKeyHex) => {
  if (!signatureObj || typeof signatureObj !== "object") return false;
  const { payload, sig } = signatureObj;
  if (!payload || !sig) return false;

  const { primary, legacy } = computeHmacSignature(payload, mgmtSecretKey, encryptionKeyHex);
  if (sig === primary) return true;
  if (legacy && sig === legacy) return true;
  return false;
};

/**
 * Rebuild v2 signed response for client.
 */
export const rebuildSignedV2 = ({
  platform,
  clientId,
  key,
  status,
  expiryDate,
  licenseId,
  softwareName,
  softwareKey,
  mgmtSecretKey,
  encryptionKeyHex
}) => {
  const payload = {
    v: 2,
    platform: platform || "web",
    client_id: clientId,
    key: key || "",
    status,
    expiry_date: expiryDate,
    license_id: licenseId,
    signed_at: new Date().toISOString(),
    software_name: softwareName,
    software_key: softwareKey
  };

  const { primary } = computeHmacSignature(payload, mgmtSecretKey, encryptionKeyHex);
  return {
    signature: {
      payload,
      sig: primary
    }
  };
};

/**
 * Assert signed_at is not more than 5 minutes in the future.
 */
export const assertSignedAtNotFuture = (signedAt, skewMs = 5 * 60 * 1000) => {
  if (!signedAt) return;
  const ts = Date.parse(signedAt);
  if (Number.isNaN(ts)) {
    throw new Error("Invalid signed_at");
  }
  if (ts - Date.now() > skewMs) {
    throw new Error("signed_at is too far in the future");
  }
};
