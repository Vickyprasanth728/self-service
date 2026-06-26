import fs from "fs";
import path from "path";
import { encryptLicense } from "../crypto/decryptLicense.js";
import { resolveLicensePath } from "../utils/resolveLicensePath.js";

const ENCRYPTION_KEY = "926cf8bd00a56086567d960cf2b7fa16a01c662081145f4af68a6ebd3049608b";


export async function saveState(softwareName, platform, path, lastSeen) {
  try {
    const today = new Date().toISOString().split("T")[0]; 

    if (lastSeen && lastSeen === today) {
      console.log("Same date --> Skipping update");
      return false;
    }

    const stateData = {
      lastSeen: today,
    };

    const encryptedState = await encryptLicense(stateData, ENCRYPTION_KEY);

    const stTmpPath = path.replace("st.dat", "st.tmp");

    fs.writeFileSync(stTmpPath, encryptedState, "utf-8");
    fs.renameSync(stTmpPath, path);

    console.log("State updated");
    return true;

  } catch (error) {
    console.error("saveState Error:", error.message);
    throw error;
  }
}

// export async function saveState(softwareName, platform, path, lastSeen) {
//   const now = new Date();
//   const localTime = new Date(now.getTime() - now.getTimezoneOffset() * 60000,).toISOString();

//   const stateData = {
//     lastSeen: localTime,
//   };

//   const encryptedState = await encryptLicense(stateData, ENCRYPTION_KEY);

//   // const stDatPath = await resolveLicensePath(softwareName, platform, "st.dat");
//   const stDatPath = path;
//   const stTmpPath = stDatPath.replace("st.dat", "st.tmp");

//   //fs.writeFileSync(stTmpPath, JSON.stringify(encryptedState), "utf-8");
//   fs.writeFileSync(stTmpPath, encryptedState, "utf-8");
//   fs.renameSync(stTmpPath, stDatPath);

//   return true;
// }
