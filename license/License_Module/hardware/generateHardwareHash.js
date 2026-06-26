import crypto from "crypto";
import { collectHardwareIdentifiers } from "./collectHardwareIdentifiers.js";

export async function generateHardwareHash(platform) {
  const identifiers = await collectHardwareIdentifiers(platform);
  //return identifiers;
  const fingerprint = [
    identifiers.diskSerial,
    identifiers.biosSerial,
    identifiers.machineGuid,
    identifiers.macAddress,
    identifiers.cpuId,
  ].join("|");
  const hardwareFingerprint = crypto.createHash("sha256").update(fingerprint).digest("hex");
  return { hardwareFingerprint };
}
