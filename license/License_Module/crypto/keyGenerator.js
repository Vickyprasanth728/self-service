import os from "os";
import path from "path";
import fs from "fs";
import crypto from "crypto";
export function keys() {
  //const basePath = "C:\\Users\\DELL\\OneDrive\\ドキュメント\\GitHub\\License\\LicenseGenerator";
  //const privateKeyPath = path.join(basePath, "private.pem");
  //const publicKeyPath  = path.join(basePath, "public.pem");
  const publicKeys = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAfZRbFilO43x1tT6tPSMU4RnK6dKc8H+tm+KVj8DQXIo=
-----END PUBLIC KEY-----`;
  return {
    //privateKey: fs.readFileSync(privateKeyPath, "utf8"),
    //publicKey:  fs.readFileSync(publicKeyPath, "utf8"),
    publicKey: publicKeys,
  };
}

export async function signPayload() {
  const data =
    "45ca31c3315a5978f40438aab46040d75e99c9b125c2fd01db6e10ac80bef906|2027-03-07|License";
  const privateKey = keys().privateKey;
  const signature = crypto.sign(null, Buffer.from(data), privateKey);
  console.log("Signature:", signature.toString("base64"));
  return signature.toString("base64");
}
