import nodemailer from "nodemailer";
import { env } from "../../config/env.js";
import { AppError } from "../../common/errors/AppError.js";
import { ERROR_CODES } from "../../common/errors/errorCodes.js";
import { logger } from "../../config/logger.js";

let transporter;

const getTransporter = () => {
  if (transporter) {
    return transporter;
  }

  if (!env.mail.enabled) {
    throw new AppError({
      statusCode: 503,
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: "Email service is not configured"
    });
  }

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

export const sendPasswordResetEmail = async ({ to, username, resetUrl }) => {
  const subject = "Reset your Self Service password";
  const text = [
    `Hello ${username},`,
    "",
    "We received a request to reset your password.",
    `Use this link to set a new password: ${resetUrl}`,
    "",
    "If you did not request this, you can ignore this email."
  ].join("\n");
  const html = `
    <p>Hello ${username},</p>
    <p>We received a request to reset your password.</p>
    <p><a href="${resetUrl}">Reset your password</a></p>
    <p>If you did not request this, you can ignore this email.</p>
  `;

  if (!env.mail.enabled) {
    logger.warn("Password reset email skipped because SMTP is not configured", {
      to,
      resetUrl
    });
    return;
  }

  await getTransporter().sendMail({
    from: env.mail.from,
    to,
    subject,
    text,
    html
  });
};
