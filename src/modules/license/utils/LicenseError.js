import { getLicenseCodeMeta } from "../constants/licenseCodes.js";

export class LicenseError extends Error {
  /**
   * @param {string} codeKey - key from LICENSE_CODES
   * @param {{ message?: string, mismatchField?: string, details?: object, httpStatus?: number }} [extra]
   */
  constructor(codeKey, extra = {}) {
    const meta = getLicenseCodeMeta(codeKey);
    super(extra.message || meta.message);
    this.name = "LicenseError";
    this.isLicenseError = true;
    this.codeKey = codeKey;
    this.code = meta.code;
    this.httpStatus = extra.httpStatus || meta.httpStatus;
    this.mismatchField = extra.mismatchField ?? meta.mismatchField ?? undefined;
    this.details = extra.details ?? undefined;
  }

  toJSON() {
    return {
      success: false,
      code: this.code,
      message: this.message,
      ...(this.mismatchField ? { mismatchField: this.mismatchField } : {}),
      ...(this.details ? { details: this.details } : {})
    };
  }
}

export const isLicenseError = (err) =>
  Boolean(err && (err.isLicenseError || err instanceof LicenseError || err.name === "LicenseError"));
