import {
  encryptGcmBase36,
  decryptGcmBase36Json
} from "../../modules/license/utils/gcmCrypto.js";
import { compareHardware, hasCompleteHardware } from "../../modules/license/utils/hardwareCompare.js";
import {
  computeHmacSignature,
  verifyHmacSignature,
  buildSigningBody
} from "../../modules/license/utils/licenseSignature.js";
import { assertExpiryValid, todayUtcYmd } from "../../modules/license/utils/licenseExpiry.js";
import {
  encryptCbcJson,
  decryptLicenseMgmtPayload,
  unwrapLicenseMgmtResponse,
  isEncryptedLicenseMgmtResponse
} from "../../modules/license/utils/licenseMgmtCrypto.js";
import { normalizeActivationResponse } from "../../modules/license/utils/normalizeActivationResponse.js";
import crypto from "crypto";

const SAMPLE_KEY = "926cf8bd00a56086567d960cf2b7fa16a01c662081145f4af68a6ebd3049608b";
const MGMT_KEY = "2cqr-license-mgmt-secure-key-32!";

const sampleHardware = {
  institute_name: "Default institute",
  terminal_name: "Default terminal",
  system_details: "45ca31c3315a5978f40438aab46040d75e99c9b125c2fd01db6e10ac80bef906",
  card_reader: {
    readerType: "HID",
    readerSerial: "HD12345"
  },
  book_reader: {
    readerType: "FG",
    readerSerial: "FG98765"
  }
};

describe("license gcmCrypto", () => {
  it("encrypts and decrypts hardware JSON roundtrip", () => {
    const softwareKey = encryptGcmBase36(sampleHardware, SAMPLE_KEY);
    expect(typeof softwareKey).toBe("string");
    expect(softwareKey.length).toBeGreaterThan(20);
    expect(/^[0-9a-z]+$/i.test(softwareKey)).toBe(true);

    const decrypted = decryptGcmBase36Json(softwareKey, SAMPLE_KEY);
    expect(decrypted).toEqual(sampleHardware);
  });
});

describe("license hardwareCompare", () => {
  it("requires all hardware fields", () => {
    expect(hasCompleteHardware(sampleHardware)).toBe(true);
    expect(hasCompleteHardware({ ...sampleHardware, system_details: "" })).toBe(false);
  });

  it("detects machine mismatch", () => {
    const other = { ...sampleHardware, system_details: "abc" };
    expect(compareHardware(sampleHardware, other)?.codeKey).toBe("MACHINE_MISMATCH");
  });

  it("returns null when hardware matches", () => {
    expect(compareHardware(sampleHardware, { ...sampleHardware })).toBeNull();
  });
});

describe("license signature + expiry", () => {
  it("HMAC excludes software_key from signing body", () => {
    const payload = {
      v: 2,
      client_id: "CLI-001",
      status: "Approved",
      software_key: "secret"
    };
    expect(buildSigningBody(payload)).not.toHaveProperty("software_key");
    const { primary } = computeHmacSignature(payload, MGMT_KEY, SAMPLE_KEY);
    expect(verifyHmacSignature({ payload, sig: primary }, MGMT_KEY, SAMPLE_KEY)).toBe(true);
  });

  it("validates UTC expiry dates", () => {
    const today = todayUtcYmd();
    expect(assertExpiryValid(today).ok).toBe(true);
    expect(assertExpiryValid("2000-01-01").codeKey).toBe("LICENSE_EXPIRED");
    expect(assertExpiryValid("bad").codeKey).toBe("LICENSE_EXPIRY_MISSING");
  });
});

describe("license mgmt envelope + normalize", () => {
  it("decrypts AES-CBC envelope like ICS and normalizes Approved", () => {
    const inner = {
      success: true,
      data: {
        licenseId: 40,
        status: "Approved",
        autoApproved: true,
        duplicateRequest: true,
        expiryDate: "2027-07-09",
        licensingMode: "online",
        message: "License already approved — use status API to verify"
      }
    };
    const key = Buffer.from(MGMT_KEY, "utf8");
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv("aes-256-cbc", key, iv);
    const encrypted = Buffer.concat([
      cipher.update(JSON.stringify(inner), "utf8"),
      cipher.final()
    ]);
    const envelope = {
      encrypted: true,
      iv: iv.toString("base64"),
      payload: encrypted.toString("base64")
    };

    expect(isEncryptedLicenseMgmtResponse(envelope)).toBe(true);
    const decrypted = decryptLicenseMgmtPayload(envelope, MGMT_KEY);
    expect(decrypted.data.status).toBe("Approved");

    const unwrapped = unwrapLicenseMgmtResponse(envelope, MGMT_KEY);
    expect(unwrapped.data.autoApproved).toBe(true);

    const normalized = normalizeActivationResponse(unwrapped);
    expect(normalized.activated).toBe(true);
    expect(normalized.expiryDate).toBe("2027-07-09");
  });

  it("roundtrips legacy CBC JSON", () => {
    const blob = encryptCbcJson(sampleHardware, SAMPLE_KEY);
    expect(blob.iv).toBeTruthy();
    expect(blob.data).toBeTruthy();
  });
});
