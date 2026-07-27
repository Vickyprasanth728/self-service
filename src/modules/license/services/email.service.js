import nodemailer from "nodemailer";
import { env } from "../../../config/env.js";
import { getLicenseCryptoConfig } from "../config/activationServer.config.js";
import { logger } from "../../../config/logger.js";

let transporter;

const getTransporter = () => {
  if (transporter) return transporter;
  if (!env.mail.enabled) return null;

  transporter = nodemailer.createTransport({
    host: env.mail.host,
    port: env.mail.port,
    secure: env.mail.secure,
    auth: {
      user: env.mail.user,
      pass: env.mail.password
    }
  });
  return transporter;
};

const canSend = () => {
  const { emailTrigger, notificationEmail } = getLicenseCryptoConfig();
  return Boolean(emailTrigger && notificationEmail && env.mail.enabled);
};

export const sendLicenseNotification = async ({
  type,
  softwareName,
  clientId,
  instituteName,
  terminalName,
  softwareKey,
  expiryDate
}) => {
  if (!canSend()) {
    return { sent: false, reason: "email_disabled_or_unconfigured" };
  }

  const { notificationEmail } = getLicenseCryptoConfig();
  const transport = getTransporter();
  if (!transport) {
    return { sent: false, reason: "smtp_unconfigured" };
  }

  const subject =
    type === "renew"
      ? `[Self Service] License renewed: ${clientId}`
      : `[Self Service] License created: ${clientId}`;

  const lines = [
    `Type: ${type}`,
    `Software: ${softwareName}`,
    `Client ID: ${clientId}`,
    `Institute: ${instituteName}`,
    `Terminal: ${terminalName}`,
    softwareKey ? `Software key: ${String(softwareKey).slice(0, 80)}...` : null,
    expiryDate ? `Expiry: ${expiryDate}` : null
  ].filter(Boolean);

  try {
    await transport.sendMail({
      from: env.mail.from,
      to: notificationEmail,
      subject,
      text: lines.join("\n")
    });
    return { sent: true };
  } catch (err) {
    logger.warn("License notification email failed", { error: err.message });
    return { sent: false, reason: err.message };
  }
};
