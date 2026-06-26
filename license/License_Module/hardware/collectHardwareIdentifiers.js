import os from "os";
import { exec } from "child_process";
import { promisify } from "util";
import { throwLicenseError } from "../core/verifyLicense.js";
import { ERROR_CODES } from "../utils/errorCodes.js";

const execAsync = promisify(exec);

async function runCommand(command) {
  try {
    const { stdout } = await execAsync(command);
    return stdout.trim();
  } catch (err) {
    return "";
  }
}

async function runPowerShell(command) {
  try {
    const { stdout } = await execAsync(
      `powershell -NoProfile -Command "${command}"`,
    );
    return stdout.trim();
  } catch (err) {
    return "";
  }
}

function parseRegOutput(output) {
  const match = output.match(/REG_SZ\s+(.+)/);
  return match ? match[1].trim() : "";
}

export async function collectHardwareIdentifiers() {
  const platform = os.platform();

  let diskSerial = "";
  let biosSerial = "";
  let machineGuid = "";
  let cpuId = "";

  if (platform === "win32") {
    diskSerial = await runPowerShell("(Get-Disk 0).SerialNumber");
    biosSerial = await runPowerShell("(Get-WmiObject Win32_BIOS).SerialNumber");
    machineGuid = parseRegOutput(
      await runCommand(
        "reg query HKEY_LOCAL_MACHINE\\SOFTWARE\\Microsoft\\Cryptography /v MachineGuid",
      ),
    );
    cpuId = await runPowerShell("(Get-WmiObject Win32_Processor).ProcessorId");
  } else if (platform === "linux") {
    diskSerial = await runCommand("lsblk -o SERIAL --noheadings | head -1");
    biosSerial = await runCommand("cat /sys/class/dmi/id/product_uuid");
    machineGuid = await runCommand("cat /etc/machine-id");
    cpuId = await runCommand("cat /sys/class/dmi/id/product_uuid");
  }

  const rawValues = [diskSerial, biosSerial, machineGuid, cpuId];
  const naCount = rawValues.filter((v) => v === null || v === undefined || v.trim() === "",).length;

  console.log("NA Count >>", naCount);

  if (naCount > 2) {
    throwLicenseError(ERROR_CODES.ADMIN_PERMISSION_DENIED);
  }

  diskSerial = normalizeIdentifier(diskSerial, "NO_DISK");
  biosSerial = normalizeIdentifier(biosSerial, "NO_BIOS");
  machineGuid = normalizeIdentifier(machineGuid, "NO_GUID");
  cpuId = normalizeIdentifier(cpuId, "NO_CPU");


  console.log("Disk Serial >>", diskSerial);
  console.log("Bios Serial >>", biosSerial);
  console.log("Machine Guid >>", machineGuid);
  console.log("CPU ID >>", cpuId);
  // const naCount = Object.values(identifiers).filter((value) => value === "NA",).length;
  // console.log("NA Count >>", naCount);
  // if (naCount > 2) {
  //   throwLicenseError(ERROR_CODES.ADMIN_PERMISSION_DENIED);
  // }

  const hardwareFingerprint = `${diskSerial}|${biosSerial}|${machineGuid}|${cpuId}`;

  return { hardwareFingerprint };
}

function normalizeIdentifier(value, fallback = "NA") {
  if (value === null || value === undefined || value.trim() === "") {
    return fallback;
  }
  return value.trim();
}
