const SENSITIVE_KEYS = [
  "password",
  "refreshtoken",
  "refresh_token",
  "accesstoken",
  "access_token",
  "token",
  "authorization",
  "sipPassword",
  "smtp_password",
  "razorpay_key_secret",
  "RAZORPAY_KEY_SECRET",
  "webhook_secret"
];

const SENSITIVE_QUERY_KEYS = new Set(
  SENSITIVE_KEYS.map((k) => k.toLowerCase())
);

const REDACTED = "***";

/** Redact known secrets from strings (SIP payloads, JSON bodies, URLs). */
export const redactSensitiveText = (value) => {
  if (value === null || value === undefined) {
    return value;
  }

  let text = String(value);

  for (const key of SENSITIVE_KEYS) {
    const pattern = new RegExp(`(${key}\\s*[=:]\\s*)([^|\\s&"']+)`, "gi");
    text = text.replace(pattern, `$1${REDACTED}`);
  }

  text = text.replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, `$1${REDACTED}`);
  text = text.replace(/("password"\s*:\s*)"[^"]*"/gi, `$1"${REDACTED}"`);
  text = text.replace(/("refreshtoken"\s*:\s*)"[^"]*"/gi, `$1"${REDACTED}"`);

  return text;
};

export const redactUrlForLog = (url) => {
  try {
    const parsed = new URL(url, "http://localhost");
    for (const key of [...parsed.searchParams.keys()]) {
      if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
        parsed.searchParams.set(key, REDACTED);
      }
    }
    const path = `${parsed.pathname}${parsed.search}`;
    return path.startsWith("/") ? path : `/${path}`;
  } catch {
    return redactSensitiveText(url);
  }
};

export const redactObjectForLog = (value, depth = 0) => {
  if (depth > 4 || value === null || value === undefined) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactObjectForLog(item, depth + 1));
  }

  if (typeof value !== "object") {
    return typeof value === "string" ? redactSensitiveText(value) : value;
  }

  const output = {};
  for (const [key, entry] of Object.entries(value)) {
    if (SENSITIVE_KEYS.some((s) => s.toLowerCase() === key.toLowerCase())) {
      output[key] = REDACTED;
    } else {
      output[key] = redactObjectForLog(entry, depth + 1);
    }
  }
  return output;
};
